-- Schema MySQL 8.0 para o sistema nassauTickets
-- Controla senhas, sequenciais diarios, guiches, usuarios e auditoria de chamadas.

CREATE DATABASE IF NOT EXISTS nassautickets
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE nassautickets;

CREATE TABLE IF NOT EXISTS tipos_senha (
  codigo CHAR(2) NOT NULL,
  nome VARCHAR(60) NOT NULL,
  descricao VARCHAR(255) NOT NULL,
  peso_prioridade TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (codigo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sequenciais_diarios (
  data_referencia DATE NOT NULL,
  tipo_codigo CHAR(2) NOT NULL,
  ultimo_numero INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (data_referencia, tipo_codigo),
  CONSTRAINT fk_seq_tipo FOREIGN KEY (tipo_codigo) REFERENCES tipos_senha (codigo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  matricula VARCHAR(30) NOT NULL,
  email VARCHAR(160) NOT NULL,
  senha_hash VARCHAR(255) NOT NULL,
  perfil ENUM('ATENDENTE', 'GESTOR') NOT NULL DEFAULT 'ATENDENTE',
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_usuarios_matricula (matricula),
  UNIQUE KEY uk_usuarios_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS guiches (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  numero TINYINT UNSIGNED NOT NULL,
  descricao VARCHAR(80) NOT NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  atendente_atual_id INT UNSIGNED NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_guiches_numero (numero),
  CONSTRAINT fk_guiches_atendente FOREIGN KEY (atendente_atual_id) REFERENCES usuarios (id)
    ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS senhas (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  codigo VARCHAR(16) NOT NULL,
  tipo_codigo CHAR(2) NOT NULL,
  data_referencia DATE NOT NULL,
  sequencial INT UNSIGNED NOT NULL,
  estado ENUM(
    'EMITIDA',
    'AGUARDANDO',
    'CHAMADA',
    'CHAMADA_NOVAMENTE',
    'EM_ATENDIMENTO',
    'ATENDIDA',
    'NAO_COMPARECEU',
    'DESCARTADA'
  ) NOT NULL DEFAULT 'EMITIDA',
  chamadas_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  guiche_id INT UNSIGNED NULL,
  atendente_id INT UNSIGNED NULL,
  emitida_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  primeira_chamada_em DATETIME(3) NULL,
  segunda_chamada_em DATETIME(3) NULL,
  inicio_atendimento_em DATETIME(3) NULL,
  finalizada_em DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_senhas_codigo (codigo),
  INDEX idx_senhas_fila (data_referencia, estado, tipo_codigo, id),
  INDEX idx_senhas_atendente_ativa (atendente_id, estado),
  CONSTRAINT fk_senhas_tipo FOREIGN KEY (tipo_codigo) REFERENCES tipos_senha (codigo),
  CONSTRAINT fk_senhas_guiche FOREIGN KEY (guiche_id) REFERENCES guiches (id) ON DELETE SET NULL,
  CONSTRAINT fk_senhas_atendente FOREIGN KEY (atendente_id) REFERENCES usuarios (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auditoria_chamadas (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  senha_id BIGINT UNSIGNED NOT NULL,
  atendente_id INT UNSIGNED NULL,
  guiche_id INT UNSIGNED NULL,
  evento ENUM(
    'EMISSAO',
    'CHAMADA',
    'CHAMADA_NOVAMENTE',
    'INICIO_ATENDIMENTO',
    'FINALIZACAO',
    'NAO_COMPARECEU',
    'DESCARTADA'
  ) NOT NULL,
  ocorrido_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  INDEX idx_auditoria_painel (evento, ocorrido_em DESC, id DESC),
  INDEX idx_auditoria_senha (senha_id),
  CONSTRAINT fk_auditoria_senha FOREIGN KEY (senha_id) REFERENCES senhas (id) ON DELETE CASCADE,
  CONSTRAINT fk_auditoria_atendente FOREIGN KEY (atendente_id) REFERENCES usuarios (id) ON DELETE SET NULL,
  CONSTRAINT fk_auditoria_guiche FOREIGN KEY (guiche_id) REFERENCES guiches (id) ON DELETE SET NULL
) ENGINE=InnoDB;
