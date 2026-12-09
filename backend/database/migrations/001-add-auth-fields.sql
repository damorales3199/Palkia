ALTER TABLE `usuarios`
  MODIFY `correo` VARCHAR(254) NOT NULL,
  ADD COLUMN IF NOT EXISTS `telefono` VARCHAR(15) NULL AFTER `correo`,
  ADD COLUMN IF NOT EXISTS `tipo_documento` ENUM(
    'national-id',
    'foreign-resident',
    'passport',
    'other'
  ) NULL AFTER `telefono`;

INSERT INTO `roles` (`nombre`)
SELECT 'cliente'
WHERE NOT EXISTS (
  SELECT 1
  FROM `roles`
  WHERE LOWER(`nombre`) = 'cliente'
);
