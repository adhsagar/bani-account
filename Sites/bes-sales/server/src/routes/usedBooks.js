const express = require('express');
const { UsedBook, Customer, DailyPeriod, Transaction, sequelize } = require('../models');
const { staffUp, adminUp } = require('../middleware/rbac');
const emailService = require('../services/emailService');
const transactionService = require('../services/transactionService');
const { Op } = require('sequelize');

const router = express.Router();

// GET /api/used-books - List all books with filters
router.get('/', async (req, res, next) => {
  try {
    const { status, seller_id, buyer_id, book_id, q } = req.query;
    const where = {};

    if (status) where.status = status;
    if (seller_id) where.seller_id = seller_id;
    if (buyer_id) where.buyer_id = buyer_id;
    if (book_id) where.book_id = book_id;

    if (q) {
      where[Op.or] = [
        { title: { [Op.like]: `%${q}%` } },
        { publisher: { [Op.like]: `%${q}%` } },
        { book_id: { [Op.like]: `%${q}%` } }
      ];
    }

    const books = await UsedBook.findAll({
      where,
      include: [
        { model: Customer, as: 'seller', attributes: ['id', 'name', 'phone', 'email'] },
        { model: Customer, as: 'buyer', attributes: ['id', 'name', 'phone', 'email'] }
      ],
      order: [['id', 'DESC']]
    });

    res.json(books);
  } catch (error) {
    next(error);
  }
});

// GET /api/used-books/stock - Available books grouped with counts
router.get('/stock', async (req, res, next) => {
  try {
    const { q } = req.query;
    const where = { status: 'available' };

    if (q) {
      where[Op.or] = [
        { title: { [Op.like]: `%${q}%` } },
        { publisher: { [Op.like]: `%${q}%` } }
      ];
    }

    const stock = await UsedBook.findAll({
      attributes: [
        'title',
        'publisher',
        [sequelize.fn('COUNT', sequelize.col('id')), 'available_stock'],
        [sequelize.fn('AVG', sequelize.col('sale_price')), 'avg_sale_price']
      ],
      where,
      group: ['title', 'publisher'],
      order: [['title', 'ASC']]
    });

    res.json(stock);
  } catch (error) {
    next(error);
  }
});

// POST /api/used-books/intake - Register a new book (Staff+)
router.post('/intake', staffUp, async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { title, publisher, author, condition, purchase_price, sale_price, seller_id, remarks } = req.body;

    if (!title || !publisher || !seller_id) {
      return res.status(400).json({ error: 'Title, Publication, and Seller are required.' });
    }

    // Verify open period
    const todayStr = new Date().toISOString().split('T')[0];
    const period = await DailyPeriod.findOne({
      where: { status: ['open', 'reopened'] },
      transaction: t
    });

    if (!period) {
      return res.status(400).json({ error: 'No open day session found for today. Please open the day first.' });
    }

    // Verify seller customer exists
    const seller = await Customer.findByPk(seller_id, { transaction: t });
    if (!seller) {
      return res.status(404).json({ error: 'Seller customer not found.' });
    }

    // Create the book
    const usedBook = await UsedBook.create({
      title,
      publisher,
      author: author || null,
      condition: condition || 'good',
      purchase_price: parseFloat(purchase_price) || 0.00,
      sale_price: parseFloat(sale_price) || 0.00,
      seller_id,
      status: 'available',
      intake_date: todayStr,
      daily_period_id: period.id,
      created_by: req.userId,
      remarks: remarks || null
    }, { transaction: t });

    // Format Book ID UB-XXXXX using the auto-increment ID
    const bookId = `UB-${String(usedBook.id).padStart(5, '0')}`;
    await usedBook.update({ book_id: bookId }, { transaction: t });

    await t.commit();

    // Send intake email notification (fire-and-forget)
    emailService.notifyUsedBookIntake(usedBook, seller);

    res.status(201).json(usedBook);
  } catch (error) {
    await t.rollback();
    next(error);
  }
});

// Common logic to perform sale of a used book
async function processUsedBookSale(req, res, next, usedBook) {
  const { buyer_id, payment_method, payment_account, remarks } = req.body;

  if (!buyer_id || !payment_method) {
    return res.status(400).json({ error: 'Buyer and Payment Method are required.' });
  }

  // Verify open period
  const todayStr = new Date().toISOString().split('T')[0];
  const period = await DailyPeriod.findOne({
    where: { status: ['open', 'reopened'] }
  });

  if (!period) {
    return res.status(400).json({ error: 'No open day session found for today. Please open the day first.' });
  }

  // Verify buyer customer
  const buyer = await Customer.findByPk(buyer_id);
  if (!buyer) return res.status(404).json({ error: 'Buyer customer not found.' });

  const seller = await Customer.findByPk(usedBook.seller_id);

  // Optimistic locking update to claim the book
  const [affectedCount] = await UsedBook.update({
    status: 'sold',
    buyer_id,
    sold_date: todayStr
  }, {
    where: { id: usedBook.id, status: 'available' }
  });

  if (affectedCount === 0) {
    return res.status(400).json({ error: 'Book is no longer available.' });
  }

  try {
    // 1. Create the sale transaction (debits Counter Cash/Fonepay, credits Shop Sales)
    // Matches the selected payment method (Cash, online/fonepay, or credit)
    let saleType = 'cash_shop_sale';
    if (payment_method === 'fonepay' || payment_method === 'esewa' || payment_method === 'khalti' || payment_method === 'nepalpay' || payment_method === 'bank') {
      saleType = 'online_shop_sale';
    } else if (payment_method === 'credit') {
      saleType = 'credit_shop_sale';
    }

    const saleTxn = await transactionService.createTransaction({
      type: saleType,
      date: todayStr,
      amount: parseFloat(usedBook.sale_price),
      paymentMethod: payment_method,
      paymentAccount: payment_account || null,
      customerId: buyer_id,
      remarks: `Used Book Sale - ID: ${usedBook.book_id} | Title: ${usedBook.title} | Buyer: ${buyer.name}`,
      status: 'active'
    }, req.userId);

    // 2. Create the consignment seller credit transaction (debits Shop Sales, credits Customer Receivable)
    let sellerCreditTxn = null;
    if (parseFloat(usedBook.purchase_price) > 0) {
      sellerCreditTxn = await transactionService.createTransaction({
        type: 'used_book_seller_credit',
        date: todayStr,
        amount: parseFloat(usedBook.purchase_price),
        customerId: usedBook.seller_id,
        remarks: `Used Book Sold Consignment Credit - ID: ${usedBook.book_id} | Title: ${usedBook.title} | Seller: ${seller ? seller.name : 'Unknown'}`,
        status: 'active'
      }, req.userId);
    }

    // Reload book details for response
    const updatedBook = await UsedBook.findByPk(usedBook.id, {
      include: [
        { model: Customer, as: 'seller', attributes: ['id', 'name', 'phone', 'email'] },
        { model: Customer, as: 'buyer', attributes: ['id', 'name', 'phone', 'email'] }
      ]
    });

    // Send email notifications
    emailService.notifyUsedBookSale(updatedBook, buyer, seller);

    res.json({
      message: 'Sale processed successfully',
      book: updatedBook,
      sale_transaction: saleTxn,
      seller_credit_transaction: sellerCreditTxn
    });
  } catch (error) {
    // If financial transaction fails, revert book status to available
    await UsedBook.update({
      status: 'available',
      buyer_id: null,
      sold_date: null
    }, {
      where: { id: usedBook.id }
    });
    next(error);
  }
}

// POST /api/used-books/sell - Sell oldest copy using FIFO (Staff+)
router.post('/sell', staffUp, async (req, res, next) => {
  try {
    const { title, publisher } = req.body;

    if (!title || !publisher) {
      return res.status(400).json({ error: 'Title and Publication are required for FIFO selection.' });
    }

    // Find the oldest available book copy (FIFO)
    const usedBook = await UsedBook.findOne({
      where: { title, publisher, status: 'available' },
      order: [['intake_date', 'ASC'], ['id', 'ASC']]
    });

    if (!usedBook) {
      return res.status(404).json({ error: 'No available book found with this Title and Publication.' });
    }

    await processUsedBookSale(req, res, next, usedBook);
  } catch (error) {
    next(error);
  }
});

// POST /api/used-books/sell-by-id/:bookId - Sell specific book directly (Staff+)
router.post('/sell-by-id/:bookId', staffUp, async (req, res, next) => {
  try {
    const { bookId } = req.params;

    const usedBook = await UsedBook.findOne({
      where: { book_id: bookId }
    });

    if (!usedBook) {
      return res.status(404).json({ error: `Book with ID ${bookId} not found.` });
    }

    if (usedBook.status !== 'available') {
      return res.status(400).json({ error: `Book ${bookId} is not available (current status: ${usedBook.status}).` });
    }

    await processUsedBookSale(req, res, next, usedBook);
  } catch (error) {
    next(error);
  }
});

// POST /api/used-books/:id/void - Void intake or void sale (Admin+)
router.post('/:id/void', adminUp, async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!reason) {
      return res.status(400).json({ error: 'Reason is required to void entries.' });
    }

    const usedBook = await UsedBook.findByPk(id, { transaction: t });
    if (!usedBook) return res.status(404).json({ error: 'Book not found.' });

    // Verify open period
    const todayStr = new Date().toISOString().split('T')[0];
    const period = await DailyPeriod.findOne({
      where: { status: ['open', 'reopened'] },
      transaction: t
    });

    if (!period) {
      return res.status(400).json({ error: 'No open day session found for today. Please open the day first.' });
    }

    if (usedBook.status === 'void') {
      return res.status(400).json({ error: 'Book is already void.' });
    }

    if (usedBook.status === 'available') {
      // Voiding intake (just mark book as void)
      await usedBook.update({
        status: 'void',
        remarks: usedBook.remarks ? `${usedBook.remarks} | Voided: ${reason}` : `Voided: ${reason}`
      }, { transaction: t });

      await t.commit();
      return res.json({ message: 'Book intake voided successfully', book: usedBook });
    }

    if (usedBook.status === 'sold') {
      // Voiding sale:
      // 1. Find all active financial transactions matching this book ID
      const linkedTxns = await Transaction.findAll({
        where: {
          remarks: { [Op.like]: `%${usedBook.book_id}%` },
          status: 'active'
        },
        transaction: t
      });

      // 2. Void them via transactionService (runs in sequence, cannot pass outer Sequelize transaction because it starts its own)
      await t.commit(); // commit outer so transactionService is free to alter records without deadlock

      for (const txn of linkedTxns) {
        await transactionService.voidTransaction(txn.id, `Reverting used book sale: ${reason}`, req.userId);
      }

      // 3. Revert book status back to available
      await usedBook.update({
        status: 'available',
        buyer_id: null,
        sold_date: null,
        remarks: usedBook.remarks ? `${usedBook.remarks} | Sale Voided: ${reason}` : `Sale Voided: ${reason}`
      });

      return res.json({ message: 'Book sale voided successfully, returned to available stock', book: usedBook });
    }

    return res.status(400).json({ error: 'Cannot void book with current status.' });
  } catch (error) {
    // If active transaction, try rolling back
    if (!t.finished) await t.rollback();
    next(error);
  }
});

module.exports = router;
