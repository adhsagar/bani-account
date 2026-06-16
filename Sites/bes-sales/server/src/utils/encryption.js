const crypto = require('crypto');

const INSECURE_DEFAULT_KEY = 'default-insecure-key-change-in-production';
const IV_LENGTH = 16;
const GCM_IV_LENGTH = 12;
const GCM_AUTH_TAG_LENGTH = 16;

function getEncryptionKey() {
  const rawKey = process.env.ENCRYPTION_KEY;

  if (!rawKey || rawKey === INSECURE_DEFAULT_KEY || rawKey.length < 32) {
    throw new Error('ENCRYPTION_KEY must be set to a unique value with at least 32 characters');
  }

  if (/^[a-f0-9]{64}$/i.test(rawKey)) {
    return Buffer.from(rawKey, 'hex');
  }

  return crypto.createHash('sha256').update(rawKey, 'utf8').digest();
}

function getLegacyEncryptionKey() {
  return Buffer.from(process.env.ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32));
}

function encrypt(text) {
  const iv = crypto.randomBytes(GCM_IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv, {
    authTagLength: GCM_AUTH_TAG_LENGTH
  });

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();

  return ['v2', iv.toString('hex'), authTag.toString('hex'), encrypted].join(':');
}

function decrypt(encryptedText) {
  if (encryptedText.startsWith('v2:')) {
    const parts = encryptedText.split(':');
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted value format');
    }

    const [, ivHex, authTagHex, encrypted] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivHex, 'hex'), {
      authTagLength: GCM_AUTH_TAG_LENGTH
    });
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  const parts = encryptedText.split(':');
  if (parts.length !== 2) {
    throw new Error('Invalid encrypted value format');
  }

  const iv = Buffer.from(parts[0], 'hex');
  const decipher = crypto.createDecipheriv(
    'aes-256-cbc',
    getLegacyEncryptionKey(),
    iv
  );

  let decrypted = decipher.update(parts[1], 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

module.exports = { encrypt, decrypt, getEncryptionKey };
