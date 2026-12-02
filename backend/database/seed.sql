-- Dados iniciais para tipos de senha e guiches do laboratorio.
-- Para criar tambem os usuarios iniciais com senha criptografada via bcrypt,
-- execute: npm run db:init

USE nassautickets;

INSERT INTO tipos_senha (codigo, nome, descricao, peso_prioridade)
VALUES
  ('SP', 'Prioritária', 'Idosos, gestantes, pessoas com deficiência e outros casos previstos em lei', 3),
  ('SE', 'Retirada de exames', 'Para buscar resultados de exames já realizados', 2),
  ('SG', 'Geral', 'Atendimento geral', 1)
ON DUPLICATE KEY UPDATE
  nome = VALUES(nome),
  descricao = VALUES(descricao),
  peso_prioridade = VALUES(peso_prioridade);

INSERT INTO guiches (numero, descricao, ativo)
VALUES
  (1, 'Guichê 01', 1),
  (2, 'Guichê 02', 1),
  (3, 'Guichê 03', 1),
  (4, 'Guichê 04', 1)
ON DUPLICATE KEY UPDATE
  descricao = VALUES(descricao),
  ativo = VALUES(ativo);
