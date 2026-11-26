import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function keyBytes(encoded) {
  const key = Buffer.from(encoded || '', 'base64');
  if (key.length !== 32) throw new Error('MAIL_CONFIG_KEY deve conter 32 bytes em base64.');
  return key;
}

export function encryptAppPassword(password, encodedKey) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyBytes(encodedKey), iv);
  const encrypted = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join(':');
}

export function decryptAppPassword(value, encodedKey) {
  const [version, iv, tag, encrypted] = String(value || '').split(':');
  if (version !== 'v1' || !iv || !tag || !encrypted) throw new Error('Configuração de e-mail inválida.');
  const decipher = createDecipheriv('aes-256-gcm', keyBytes(encodedKey), Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'base64url')), decipher.final()]).toString('utf8');
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function receiptMessage({ protocol, sectorName, typeName, month, year, submittedAt, version, publicUrl }) {
  const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'full', timeStyle: 'short' }).format(new Date(submittedAt));
  const subject = `Pedido enviado ao CCN — ${protocol}`;
  const text = `O CCN recebeu o pedido de ${typeName} de ${month}/${year} do setor ${sectorName} em ${date}. Protocolo: ${protocol}. Versão: ${version}. Próximas etapas: conferência pela Direção, autorização e encaminhamento ao Almoxarifado.`;
  const html = `<h2>Recebemos sua solicitação</h2><p>Olá, ${escapeHtml(sectorName)}.</p><p>Seu pedido de <b>${escapeHtml(typeName)}</b> para <b>${escapeHtml(month)}/${year}</b> foi registrado em ${escapeHtml(date)}.</p><p>Protocolo: <b>${escapeHtml(protocol)}</b><br>Versão do pedido: <b>${version}</b></p><p>Você pode acompanhar o andamento no <a href="${escapeHtml(publicUrl)}/usuario">painel do setor</a>.</p><p>Materiais CCN · UFPI</p>`;
  return { subject, text, html, date };
}
