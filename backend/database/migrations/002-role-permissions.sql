INSERT INTO `roles` (`nombre`)
SELECT seeded.`nombre`
FROM (
  SELECT 'cliente' AS `nombre`
  UNION ALL SELECT 'operador'
  UNION ALL SELECT 'vigilante'
  UNION ALL SELECT 'supervisor'
  UNION ALL SELECT 'administrador'
) AS seeded
WHERE NOT EXISTS (
  SELECT 1
  FROM `roles`
  WHERE LOWER(`roles`.`nombre`) = LOWER(seeded.`nombre`)
);

INSERT INTO `permisos` (`nombre`)
SELECT seeded.`nombre`
FROM (
  SELECT 'cliente.dashboard' AS `nombre`
  UNION ALL SELECT 'cliente.perfil'
  UNION ALL SELECT 'cliente.vehiculos'
  UNION ALL SELECT 'cliente.reservas'
  UNION ALL SELECT 'cliente.historial'
  UNION ALL SELECT 'operador.dashboard'
  UNION ALL SELECT 'operador.accesos'
  UNION ALL SELECT 'operador.espacios'
  UNION ALL SELECT 'operador.facturas'
  UNION ALL SELECT 'vigilante.dashboard'
  UNION ALL SELECT 'vigilante.accesos'
  UNION ALL SELECT 'vigilante.espacios'
  UNION ALL SELECT 'vigilante.incidentes'
  UNION ALL SELECT 'supervisor.dashboard'
  UNION ALL SELECT 'supervisor.operacion'
  UNION ALL SELECT 'supervisor.reportes'
  UNION ALL SELECT 'supervisor.equipo'
  UNION ALL SELECT 'administrador.dashboard'
  UNION ALL SELECT 'administrador.usuarios'
  UNION ALL SELECT 'administrador.roles'
  UNION ALL SELECT 'administrador.tarifas'
  UNION ALL SELECT 'administrador.parqueaderos'
  UNION ALL SELECT 'administrador.reportes'
) AS seeded
WHERE NOT EXISTS (
  SELECT 1
  FROM `permisos`
  WHERE `permisos`.`nombre` = seeded.`nombre`
);

INSERT INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT `roles`.`id`, `permisos`.`id`
FROM `roles`
JOIN `permisos` ON `permisos`.`nombre` IN (
  'cliente.dashboard',
  'cliente.perfil',
  'cliente.vehiculos',
  'cliente.reservas',
  'cliente.historial'
)
WHERE LOWER(`roles`.`nombre`) = 'cliente'
  AND NOT EXISTS (
    SELECT 1
    FROM `roles_permisos`
    WHERE `roles_permisos`.`rol_id` = `roles`.`id`
      AND `roles_permisos`.`permiso_id` = `permisos`.`id`
  );

INSERT INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT `roles`.`id`, `permisos`.`id`
FROM `roles`
JOIN `permisos` ON `permisos`.`nombre` IN (
  'operador.dashboard',
  'operador.accesos',
  'operador.espacios',
  'operador.facturas'
)
WHERE LOWER(`roles`.`nombre`) = 'operador'
  AND NOT EXISTS (
    SELECT 1
    FROM `roles_permisos`
    WHERE `roles_permisos`.`rol_id` = `roles`.`id`
      AND `roles_permisos`.`permiso_id` = `permisos`.`id`
  );

INSERT INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT `roles`.`id`, `permisos`.`id`
FROM `roles`
JOIN `permisos` ON `permisos`.`nombre` IN (
  'vigilante.dashboard',
  'vigilante.accesos',
  'vigilante.espacios',
  'vigilante.incidentes'
)
WHERE LOWER(`roles`.`nombre`) = 'vigilante'
  AND NOT EXISTS (
    SELECT 1
    FROM `roles_permisos`
    WHERE `roles_permisos`.`rol_id` = `roles`.`id`
      AND `roles_permisos`.`permiso_id` = `permisos`.`id`
  );

INSERT INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT `roles`.`id`, `permisos`.`id`
FROM `roles`
JOIN `permisos` ON `permisos`.`nombre` IN (
  'supervisor.dashboard',
  'supervisor.operacion',
  'supervisor.reportes',
  'supervisor.equipo'
)
WHERE LOWER(`roles`.`nombre`) = 'supervisor'
  AND NOT EXISTS (
    SELECT 1
    FROM `roles_permisos`
    WHERE `roles_permisos`.`rol_id` = `roles`.`id`
      AND `roles_permisos`.`permiso_id` = `permisos`.`id`
  );

INSERT INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT `roles`.`id`, `permisos`.`id`
FROM `roles`
JOIN `permisos` ON `permisos`.`nombre` IN (
  'administrador.dashboard',
  'administrador.usuarios',
  'administrador.roles',
  'administrador.tarifas',
  'administrador.parqueaderos',
  'administrador.reportes'
)
WHERE LOWER(`roles`.`nombre`) = 'administrador'
  AND NOT EXISTS (
    SELECT 1
    FROM `roles_permisos`
    WHERE `roles_permisos`.`rol_id` = `roles`.`id`
      AND `roles_permisos`.`permiso_id` = `permisos`.`id`
  );
