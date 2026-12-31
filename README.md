# Asistente taxativo

App instalable para consultores ambientales en Guatemala. Ayuda a taxar proyectos y a auditar expedientes con el listado taxativo y el RECSA. Propone y sustenta: el criterio es del consultor y la categoría la resuelve el MARN.

- `index.html`, `estilos.css`, `reglas.js`, `app.js`, `sw.js`: la app. Al cambiar cualquiera, subir `VERSION` en `sw.js`.
- `buscar.py`, `extraer.py`: buscan las normas en el sitio del MARN, las corroboran y las convierten. Corren cada día en GitHub Actions. Al corregir la lectura, subir `LECTOR` en `buscar.py`.
- `normas/`: resultado en markdown y en datos, con el historial de cambios.
- `normas/lecturas-264-2019.json`: lecturas de apoyo del acuerdo anterior para las filas contradictorias.

Los proyectos se guardan solo en el dispositivo de cada persona.
