const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UsedBook = sequelize.define('used_books', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    book_id: {
      type: DataTypes.STRING(20),
      unique: true,
      allowNull: true,
      comment: 'Unique formatted code for the book label, e.g. UB-00045'
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    author: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    publisher: {
      type: DataTypes.STRING(255),
      allowNull: false,
      comment: 'Publication of the book'
    },
    condition: {
      type: DataTypes.ENUM('new', 'like_new', 'very_good', 'good', 'fair', 'poor'),
      defaultValue: 'good'
    },
    purchase_price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.00,
      comment: 'Consignment / purchase price owed to the seller'
    },
    sale_price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.00,
      comment: 'Selling price to the buyer'
    },
    status: {
      type: DataTypes.ENUM('available', 'reserved', 'sold', 'returned', 'void'),
      defaultValue: 'available',
      allowNull: false
    },
    seller_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'customers', key: 'id' }
    },
    buyer_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'customers', key: 'id' }
    },
    intake_date: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    sold_date: {
      type: DataTypes.DATEONLY,
      allowNull: true
    },
    daily_period_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'daily_periods', key: 'id' }
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'users', key: 'id' }
    },
    remarks: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  });

  return UsedBook;
};
