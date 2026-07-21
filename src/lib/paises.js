/** Países de África e Europa para cadastro de artistas */
export const PAISES_ARTISTA = [
  "Moçambique", "Angola", "África do Sul", "Cabo Verde", "Guiné-Bissau", "São Tomé e Príncipe",
  "Portugal", "Brasil", "Namíbia", "Zimbabwe", "Zâmbia", "Malawi", "Tanzânia", "Quénia",
  "Nigéria", "Gana", "Senegal", "Costa do Marfim", "Camarões", "RD Congo", "Ruanda", "Uganda",
  "Espanha", "França", "Itália", "Alemanha", "Reino Unido", "Bélgica", "Países Baixos",
  "Suíça", "Suécia", "Noruega", "Polónia", "Grécia", "Turquia", "Outro",
];

export function isArtistaExterior(nacionalidade) {
  return nacionalidade && nacionalidade !== "Moçambique";
}
