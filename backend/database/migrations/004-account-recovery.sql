ALTER TABLE `usuarios`
  ADD COLUMN IF NOT EXISTS `auth_version` int unsigned NOT NULL DEFAULT 0 AFTER `contrasena`;

CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `token_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `password_reset_token_hash` (`token_hash`),
  KEY `password_reset_user_expiry` (`usuario_id`, `expires_at`),
  CONSTRAINT `password_reset_tokens_ibfk_1`
    FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
