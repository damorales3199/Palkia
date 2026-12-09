ALTER TABLE `reservas`
  ADD COLUMN IF NOT EXISTS `vehiculo_id` int(11) DEFAULT NULL AFTER `usuario_id`,
  ADD KEY `reservas_vehiculo_id` (`vehiculo_id`);

ALTER TABLE `reservas`
  ADD CONSTRAINT `reservas_ibfk_4`
    FOREIGN KEY (`vehiculo_id`) REFERENCES `vehiculos` (`id`);
