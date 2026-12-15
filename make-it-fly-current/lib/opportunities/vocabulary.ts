// Shared labels for filters, calendars and text search.
export const STAGE_LABELS = {
  registration: "Inscrições",
  exam: "Provas",
  result: "Resultados",
  enrollment: "Matrículas",
  event: "Realização",
} as const;

export const OPPORTUNITY_CATEGORIES = [
  { id: "formacao", label: "Formação e aprendizagem" },
  { id: "bolsas", label: "Bolsas e apoios financeiros" },
  { id: "intercambios", label: "Intercâmbios" },
  { id: "competicoes", label: "Competições e hackathons" },
  { id: "pesquisa", label: "Pesquisa e inovação" },
  { id: "carreira", label: "Carreira e experiência" },
  { id: "eventos", label: "Eventos e comunidades" },
] as const;

export const AREAS = { matematica:'Matemática', fisica:'Física', quimica:'Química', biologia:'Biologia', astronomia:'Astronomia e espaço', clima:'Terra e clima', ambiente:'Meio ambiente', saude:'Saúde', neurociencia:'Neurociência', tecnologia:'Tecnologia', ia:'Inteligência artificial', robotica:'Robótica e engenharia', dados:'Dados', humanas:'Humanas e história', geografia:'Geografia', linguas:'Línguas', educacao:'Educação', artes:'Artes e design', comunicacao:'Comunicação', negocios:'Negócios', direito:'Direito e políticas públicas', 'relacoes-internacionais':'Relações internacionais', esportes:'Esportes' };

export const SUBTYPES = { olimpiada:'Olimpíada científica', vestibular:'Vestibular', hackathon:'Hackathon', curso_online:'Curso online', escola_de_verao:'Escola de verão ou inverno', estagio:'Estágio' };
