// Base de conhecimento do orientador de vacinas.
// Fonte: Calendário Nacional de Vacinação 2026 (Ministério da Saúde / PNI).
// Conferido em dezembro de 2026. Ao atualizar, mude CALENDAR_REVIEWED_AT.
//
// Este arquivo é lido pelo servidor (cálculo do que falta e trechos para a IA)
// e pela página (fontes e nomes). A IA nunca recebe nada que não esteja aqui.

export const CALENDAR_REVIEWED_AT = "dezembro de 2026";

export const SOURCES = {
  calendario: {
    title: "Calendário Nacional de Vacinação 2026",
    url: "https://www.gov.br/saude/pt-br/vacinacao/calendario"
  },
  tecnicoCrianca: {
    title: "Calendário técnico 2026: criança",
    url: "https://www.gov.br/saude/pt-br/vacinacao/calendario-tecnico/calendario-tecnico-nacional-de-vacinacao-crianca"
  },
  tecnicoAdolescente: {
    title: "Calendário técnico 2026: adolescentes e jovens",
    url: "https://www.gov.br/saude/pt-br/vacinacao/calendario-tecnico/calendario-tecnico-nacional-de-vacinacao-adolescentes-jovens"
  },
  pneumo20: {
    title: "Guia técnico da vacina pneumocócica 20-valente (2026)",
    url: "https://www.gov.br/saude/pt-br/centrais-de-conteudo/publicacoes/guias-e-manuais/2026/guia-tecnico-para-introducao-da-vacina-pneumococica-20-valente-conjugada-no-programa-nacional-de-imunizacoes.pdf"
  }
};

// Vacinas do calendário. `aliases` ajuda a reconhecer o nome que a pessoa usa.
export const VACCINES = [
  { id: "bcg", name: "BCG", aliases: ["bcg", "tuberculose"], protects: "formas graves de tuberculose",
    facts: "Dose única ao nascer. Pode ser aplicada até 4 anos, 11 meses e 29 dias." },
  { id: "hepatite_b", name: "Hepatite B", aliases: ["hepatite b", "hep b", "hepb"], protects: "hepatite B e hepatite D",
    facts: "Bebê: 1 dose ao nascer, até 30 dias de vida (depois, a proteção vem pela penta). A partir de 10 anos, quem não tem esquema completo toma 3 doses, em qualquer idade. Gestante sem esquema completo também toma as 3 doses." },
  { id: "penta", name: "Penta (DTP + Hib + hepatite B)", aliases: ["penta", "pentavalente"], protects: "difteria, tétano, coqueluche, Haemophilus influenzae b e hepatite B",
    facts: "3 doses: 2, 4 e 6 meses. Pode ser aplicada até 6 anos, 11 meses e 29 dias." },
  { id: "vip", name: "VIP (poliomielite inativada)", aliases: ["vip", "polio", "poliomielite", "paralisia infantil", "gotinha"], protects: "poliomielite (paralisia infantil)",
    facts: "3 doses (2, 4 e 6 meses), reforço aos 15 meses e 2º reforço aos 4 anos. Pode ser aplicada até 4 anos, 11 meses e 29 dias." },
  { id: "rotavirus", name: "Rotavírus", aliases: ["rotavirus", "rotavírus", "rota"], protects: "diarreia grave causada pelo rotavírus",
    facts: "2 doses: 2 e 4 meses. Prazo rígido: a 1ª dose vai de 1 mês e 15 dias até 11 meses e 29 dias, e a 2ª até 23 meses e 29 dias. Fora desse prazo a dose não é mais aplicada." },
  { id: "pneumococica", name: "Pneumocócica (Pneumo 20 / Pneumo 10)", aliases: ["pneumo", "pneumococica", "pneumocócica", "pneumo 10", "pneumo 20", "vpc10", "vpc20"], protects: "pneumonia, meningite e outras doenças pneumocócicas graves",
    facts: "Doses aos 2 e 4 meses e reforço aos 12 meses, até 4 anos, 11 meses e 29 dias. Desde junho de 2026 o SUS troca a Pneumo 10 pela Pneumo 20: durante a transição, a 1ª dose e o reforço são de Pneumo 20 e a 2ª dose pode ser de Pneumo 10. A partir dos 60 anos, a Pneumo 20 é indicada para todas as pessoas com 85 anos ou mais (e para alguns grupos especiais, como pessoas acamadas ou institucionalizadas de 60 a 84 anos e povos indígenas)." },
  { id: "meningo_c", name: "Meningocócica C", aliases: ["meningo c", "meningocócica c", "meningococica c", "meningite c"], protects: "meningite e infecções pelo meningococo C",
    facts: "2 doses: 3 e 5 meses. O reforço aos 12 meses é feito com a meningocócica ACWY. Pode ser aplicada até 4 anos, 11 meses e 29 dias." },
  { id: "meningo_acwy", name: "Meningocócica ACWY", aliases: ["acwy", "meningo acwy", "meningocócica acwy", "meningococica acwy", "meningite"], protects: "meningite e infecções pelos meningococos A, C, W e Y",
    facts: "Criança: 1 dose de reforço aos 12 meses. Adolescente: 1 dose dos 11 aos 14 anos, 11 meses e 29 dias (funciona como reforço para quem já tomou antes)." },
  { id: "influenza", name: "Influenza (gripe)", aliases: ["gripe", "influenza"], protects: "gripe e suas complicações",
    facts: "Criança de 6 meses a 5 anos, 11 meses e 29 dias: todo ano. Na primeira vez são 2 doses com 30 dias de intervalo; depois, 1 dose por ano. Pessoas com 60 anos ou mais: 1 dose por ano. Gestante: 1 dose por temporada." },
  { id: "covid", name: "Covid-19", aliases: ["covid", "covid-19", "corona", "coronavirus"], protects: "formas graves da covid-19",
    facts: "Criança: 3 doses aos 6, 7 e 9 meses (até 4 anos, 11 meses e 29 dias). Pessoas com 60 anos ou mais: 1 dose a cada 6 meses. Gestante: 1 dose a cada gestação." },
  { id: "febre_amarela", name: "Febre amarela", aliases: ["febre amarela", "fa"], protects: "febre amarela",
    facts: "Criança: 1 dose aos 9 meses e reforço aos 4 anos. De 5 a 59 anos, quem nunca tomou toma 1 dose (quem tomou a 1ª dose antes dos 5 anos e não fez reforço toma 1 reforço). A partir de 60 anos, só em situações excepcionais, com avaliação. Quem vai viajar para área de risco deve se vacinar pelo menos 10 dias antes." },
  { id: "triplice_viral", name: "Tríplice viral (sarampo, caxumba e rubéola)", aliases: ["triplice viral", "tríplice viral", "scr", "sarampo", "caxumba", "rubeola", "rubéola", "tetra viral", "tetraviral"], protects: "sarampo, caxumba e rubéola",
    facts: "Criança: 1ª dose aos 12 meses e 2ª aos 15 meses. De 5 a 29 anos, completar 2 doses. De 30 a 59 anos, 1 dose. Trabalhadores da saúde: 2 doses." },
  { id: "dtp", name: "DTP (tríplice bacteriana infantil)", aliases: ["dtp", "triplice bacteriana", "tríplice bacteriana"], protects: "difteria, tétano e coqueluche",
    facts: "1º reforço aos 15 meses e 2º reforço aos 4 anos. Só é usada até 6 anos, 11 meses e 29 dias; depois disso, usa-se a dT." },
  { id: "varicela", name: "Varicela (catapora)", aliases: ["varicela", "catapora"], protects: "varicela (catapora)",
    facts: "Criança: 1ª dose aos 15 meses e 2ª aos 4 anos, até 6 anos, 11 meses e 29 dias. Depois dessa idade, só para grupos específicos (trabalhadores da saúde e povos indígenas)." },
  { id: "hepatite_a", name: "Hepatite A", aliases: ["hepatite a", "hep a", "hepa"], protects: "hepatite A",
    facts: "1 dose aos 15 meses. Pode ser aplicada até 4 anos, 11 meses e 29 dias." },
  { id: "hpv", name: "HPV", aliases: ["hpv", "papilomavirus", "papilomavírus"], protects: "infecções pelo HPV, que podem causar câncer de colo do útero e outros cânceres",
    facts: "Dose única dos 9 aos 14 anos, 11 meses e 29 dias. Quem tem de 15 a 19 anos e nunca tomou pode ter acesso por estratégia de resgate, conforme o estado. Quem já tomou pelo menos 1 dose não precisa de outra." },
  { id: "dengue", name: "Dengue", aliases: ["dengue"], protects: "dengue",
    facts: "2 doses com 3 meses de intervalo, para quem tem de 10 a 14 anos, 11 meses e 29 dias. Quem teve dengue deve esperar 6 meses para começar." },
  { id: "dt", name: "dT (dupla adulto, antitetânica)", aliases: ["dt", "dupla adulto", "antitetanica", "antitetânica", "tetano", "tétano", "difteria"], protects: "difteria e tétano",
    facts: "A partir de 7 anos. Quem não tem 3 doses completa o esquema. Depois, 1 reforço a cada 10 anos (por exemplo aos 14, 24, 34 anos). Em caso de ferimento com risco de tétano, o reforço pode ser antecipado para 5 anos após a última dose." },
  { id: "dtpa", name: "dTpa (tríplice bacteriana adulto)", aliases: ["dtpa", "coqueluche"], protects: "difteria, tétano e coqueluche, protegendo também o bebê",
    facts: "Gestante: 1 dose a cada gestação, a partir da 20ª semana. Puérpera que não tomou na gestação: até 45 dias após o parto. Também indicada para profissionais de saúde." },
  { id: "vsr", name: "VSR (vírus sincicial respiratório)", aliases: ["vsr", "sincicial", "virus sincicial", "vírus sincicial", "bronquiolite"], protects: "bronquiolite e infecções respiratórias graves pelo VSR no bebê",
    facts: "Gestante: 1 dose a cada gestação, a partir da 28ª semana." }
];

export const VACCINE_IDS = VACCINES.map((v) => v.id);
export const vaccineById = Object.fromEntries(VACCINES.map((v) => [v.id, v]));

// Calendário da criança dose a dose. `at` = idade recomendada em meses,
// `until` = última idade (em meses completos) em que a dose ainda é aplicada.
export const CHILD_SCHEDULE = [
  { vaccine: "hepatite_b", dose: "dose ao nascer", at: 0, until: 0 },
  { vaccine: "bcg", dose: "dose única", at: 0, until: 59 },
  { vaccine: "penta", dose: "1ª dose", at: 2, until: 83 },
  { vaccine: "vip", dose: "1ª dose", at: 2, until: 59 },
  { vaccine: "rotavirus", dose: "1ª dose", at: 2, until: 11 },
  { vaccine: "pneumococica", dose: "1ª dose", at: 2, until: 59 },
  { vaccine: "meningo_c", dose: "1ª dose", at: 3, until: 59 },
  { vaccine: "penta", dose: "2ª dose", at: 4, until: 83 },
  { vaccine: "vip", dose: "2ª dose", at: 4, until: 59 },
  { vaccine: "rotavirus", dose: "2ª dose", at: 4, until: 23 },
  { vaccine: "pneumococica", dose: "2ª dose", at: 4, until: 59 },
  { vaccine: "meningo_c", dose: "2ª dose", at: 5, until: 59 },
  { vaccine: "penta", dose: "3ª dose", at: 6, until: 83 },
  { vaccine: "vip", dose: "3ª dose", at: 6, until: 59 },
  { vaccine: "covid", dose: "1ª dose", at: 6, until: 59 },
  { vaccine: "covid", dose: "2ª dose", at: 7, until: 59 },
  { vaccine: "covid", dose: "3ª dose", at: 9, until: 59 },
  { vaccine: "febre_amarela", dose: "1ª dose", at: 9, until: 59 },
  { vaccine: "pneumococica", dose: "reforço", at: 12, until: 59 },
  { vaccine: "meningo_acwy", dose: "reforço", at: 12, until: 59 },
  { vaccine: "triplice_viral", dose: "1ª dose", at: 12, until: 359 },
  { vaccine: "dtp", dose: "1º reforço", at: 15, until: 83 },
  { vaccine: "vip", dose: "reforço", at: 15, until: 59 },
  { vaccine: "triplice_viral", dose: "2ª dose", at: 15, until: 359 },
  { vaccine: "varicela", dose: "1ª dose", at: 15, until: 83 },
  { vaccine: "hepatite_a", dose: "dose única", at: 15, until: 59 },
  { vaccine: "dtp", dose: "2º reforço", at: 48, until: 83 },
  { vaccine: "vip", dose: "2º reforço", at: 48, until: 59 },
  { vaccine: "varicela", dose: "2ª dose", at: 48, until: 83 },
  { vaccine: "febre_amarela", dose: "reforço", at: 48, until: 59 },
  { vaccine: "hpv", dose: "dose única", at: 108, until: 179 }
];

// Trechos que a IA pode receber e citar. Cada um tem id, título e fonte.
const vaccineChunks = VACCINES.map((v) => ({
  id: `vac-${v.id}`,
  title: v.name,
  source: ["dengue", "meningo_acwy", "hpv", "dt", "dtpa"].includes(v.id) ? "tecnicoAdolescente"
    : v.id === "pneumococica" ? "pneumo20" : "calendario",
  text: `${v.name}. Protege contra: ${v.protects}. ${v.facts}`
}));

const generalChunks = [
  { id: "etapa-crianca", title: "Vacinas da criança", source: "tecnicoCrianca",
    text: "Criança vai de 0 a 9 anos, 11 meses e 29 dias. As vacinas devem seguir a idade e os intervalos do calendário. Doses atrasadas podem ser colocadas em dia na UBS, que ajusta o esquema conforme a idade (às vezes com menos doses)." },
  { id: "etapa-adolescente", title: "Vacinas do adolescente e jovem", source: "tecnicoAdolescente",
    text: "Adolescente e jovem vai de 10 a 24 anos. Vacinas: HPV (9 a 14 anos), dengue (10 a 14 anos, 2 doses), meningocócica ACWY (11 a 14 anos), dT com reforço a cada 10 anos (14 e 24 anos), hepatite B (3 doses se incompleto), febre amarela (1 dose se nunca tomou) e tríplice viral (2 doses até 29 anos)." },
  { id: "etapa-adulto", title: "Vacinas do adulto", source: "calendario",
    text: "Adulto vai de 25 a 59 anos. Vacinas: hepatite B (3 doses se incompleto), dT (3 doses e reforço a cada 10 anos), febre amarela (1 dose se nunca tomou), tríplice viral (1 dose de 30 a 59 anos; 2 doses até 29 anos)." },
  { id: "etapa-idoso", title: "Vacinas da pessoa idosa", source: "calendario",
    text: "Pessoa idosa: a partir de 60 anos. Vacinas: influenza todo ano, covid-19 a cada 6 meses, hepatite B (3 doses se incompleto), dT (reforço a cada 10 anos) e pneumocócica 20-valente para quem tem 85 anos ou mais. Febre amarela só em situações excepcionais." },
  { id: "etapa-gestante", title: "Vacinas da gestante", source: "calendario",
    text: "Gestante: assim que souber da gravidez, colocar em dia hepatite B e dT (3 doses cada, se incompleto), influenza (1 dose na temporada) e covid-19 (1 dose por gestação). A partir da 20ª semana, dTpa (1 dose por gestação). A partir da 28ª semana, VSR (1 dose por gestação)." },
  { id: "geral-onde", title: "Onde se vacinar em Pelotas", source: "calendario",
    text: "A vacinação do Calendário Nacional é gratuita e feita nas Unidades Básicas de Saúde (UBS). Leve a caderneta de vacinação e um documento. Para achar a UBS de referência pelo endereço e ver o horário, use a página Ajuda presencial do guia. Confirme com a UBS o horário da sala de vacina." },
  { id: "geral-caderneta", title: "Caderneta e doses atrasadas", source: "calendario",
    text: "Quem não sabe quais vacinas tomou deve levar a caderneta (ou o que tiver de registro) à sala de vacina da UBS, que avalia e atualiza. Doses atrasadas não precisam recomeçar do zero na maioria das vacinas: a equipe completa o esquema a partir do que já foi feito." }
];

export const KNOWLEDGE_CHUNKS = [...vaccineChunks, ...generalChunks];
export const chunkById = Object.fromEntries(KNOWLEDGE_CHUNKS.map((c) => [c.id, c]));
