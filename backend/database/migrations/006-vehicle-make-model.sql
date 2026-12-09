ALTER TABLE `vehiculos`
  ADD COLUMN IF NOT EXISTS `marca` varchar(80) DEFAULT NULL AFTER `tipo`,
  ADD COLUMN IF NOT EXISTS `modelo` varchar(100) DEFAULT NULL AFTER `marca`;
