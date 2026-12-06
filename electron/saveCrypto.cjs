/**
 * v2.38 V38-12：存档加密容器（纯函数，无 Electron 依赖）。
 * 单独成模块，便于 selfcheck 在 Node 中直接 require 做往返/篡改断言。
 *
 * 容器：头8（魔数 LFLS + 版本 + 类型 + 保留） + IV12 + GCM tag16 + 密文
 * 密钥：SHA-256("LingFangLu/save/v1")，所有安装一致，不绑机器/账号/路径。
 * 这是混淆级保护（防手改、防误读），不是强 DRM。
 */
const crypto = require('crypto');

const MAGIC = Buffer.from('LFLS', 'ascii');
const KEY = crypto.createHash('sha256').update('LingFangLu/save/v1').digest();
const VERSION = 1;
const TYPE_SLOT = 1, TYPE_ENDING = 2, TYPE_INDEX = 3;

function encrypt(plain, type) {
  const iv = crypto.randomBytes(12);
  const aad = Buffer.alloc(8);
  MAGIC.copy(aad, 0); aad[4] = VERSION; aad[5] = type;
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  cipher.setAAD(aad);
  const ct = Buffer.concat([cipher.update(Buffer.from(plain, 'utf8')), cipher.final()]);
  return Buffer.concat([aad, iv, cipher.getAuthTag(), ct]);
}

function decrypt(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 36) throw new Error('存档文件过短');
  if (!buf.subarray(0, 4).equals(MAGIC)) throw new Error('不是本游戏的存档');
  if (buf[4] !== VERSION) throw new Error('存档版本不支持');
  const aad = buf.subarray(0, 8), iv = buf.subarray(8, 20);
  const tag = buf.subarray(20, 36), ct = buf.subarray(36);
  const d = crypto.createDecipheriv('aes-256-gcm', KEY, iv);
  d.setAAD(aad); d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
}

module.exports = { MAGIC, KEY, VERSION, TYPE_SLOT, TYPE_ENDING, TYPE_INDEX, encrypt, decrypt };
