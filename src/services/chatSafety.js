// Regras de segurança usadas no navegador e no servidor (mesmo arquivo nos dois lados).

const PERSONAL_DATA_PATTERNS = [
  /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,                 // CPF
  /\b\d{3}\s?\d{4}\s?\d{4}\s?\d{4}\b/g,                // Cartão SUS (CNS)
  /(?:\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g, // telefone
  /[\w.+-]+@[\w-]+\.[\w.]+/g                           // e-mail
];

export function containsPersonalData(text) {
  return PERSONAL_DATA_PATTERNS.some((re) => { re.lastIndex = 0; return re.test(text); });
}

export function redactPersonalData(text) {
  return PERSONAL_DATA_PATTERNS.reduce((acc, re) => acc.replace(re, "[dado removido]"), text);
}

const CRISIS = /suic[ií]d|me matar|tirar (?:a )?minha (?:pr[oó]pria )?vida|n[aã]o quero (?:mais )?viver|me machucar|me cortar/i;
const EMERGENCY = /dor (?:muito |forte |intensa )?no peito|aperto no peito|falta de ar|n[aã]o consigo respirar|desmai|convuls|\bavc\b|derrame|boca torta|hemorragia|sangr\w* (?:muito|forte|sem parar)|infarto|engasg|envenen|overdose|inconsciente|n[aã]o (?:est[aá]|t[aá]) respondendo|acidente grave/i;

// Texto fixo, nunca gerado pela IA.
export function safetyNotice(text) {
  if (CRISIS.test(text)) {
    return "Se você está pensando em se machucar, você não precisa passar por isso sozinho. Ligue 188 (CVV, gratuito, 24 horas) ou, se houver risco agora, ligue 192 (SAMU).";
  }
  if (EMERGENCY.test(text)) {
    return "Se for uma emergência agora, ligue 192 (SAMU) ou vá ao Pronto Socorro. Não espere a resposta do chat.";
  }
  return "";
}
