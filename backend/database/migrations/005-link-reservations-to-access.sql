ALTER TABLE `ingresos_salidas`
  ADD COLUMN IF NOT EXISTS `reserva_id` int(11) DEFAULT NULL AFTER `espacio_id`,
  ADD KEY `ingresos_salidas_reserva_id` (`reserva_id`);

ALTER TABLE `ingresos_salidas`
  ADD CONSTRAINT `ingresos_salidas_ibfk_4`
    FOREIGN KEY (`reserva_id`) REFERENCES `reservas` (`id`);

ALTER TABLE `reservas`
  MODIFY `estado` enum('pendiente','confirmada','cancelada','utilizada')
    DEFAULT 'pendiente';
