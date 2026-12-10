export const catalogueBenefits: Readonly<Record<string, string>> = {
  employment: "Emprego", academic_scholarship: "Bolsa acadêmica", research_scholarship: "Bolsa de pesquisa",
  extension_scholarship: "Bolsa de extensão", monitor_scholarship: "Monitoria", internship: "Estágio",
  financial_aid: "Auxílio financeiro", housing_aid: "Moradia", mobility_aid: "Mobilidade", prize: "Prêmio",
  project_funding: "Fomento", unpaid_opportunity: "Oportunidade não remunerada", other: "Outro",
};

export const catalogueApplicants: Readonly<Record<string, string>> = {
  undergraduate_student: "Graduação", postgraduate_student: "Pós-graduação", high_school_student: "Ensino médio",
  graduate_professional: "Profissional formado", professor: "Professor", researcher: "Pesquisador",
  company: "Empresa", institution: "Instituição", mixed: "Público diverso",
};

export const catalogueApplicationRoutes: Readonly<Record<string, string>> = {
  direct_application: "Candidatura direta", direct_student_application: "Inscrição direta",
  application_via_university: "Pela universidade", application_via_department: "Pelo departamento",
  application_via_professor: "Pelo professor", application_via_project_coordinator: "Pelo coordenador",
  institutional_call: "Chamada institucional", invitation_only: "Por convite",
};
