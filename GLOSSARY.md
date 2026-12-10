# Hábitos

App personal para marcar hábitos y sostener rachas semanales. Un solo usuario.
Las decisiones de stack están en [`docs/adr/0001-stack.md`](docs/adr/0001-stack.md).

## Language

**Habit**:
Actividad que el usuario quiere hacer varias veces por semana. Tiene nombre,
cuota y color.
_Avoid_: Goal, task, routine

**Quota**:
La cantidad de días por semana (1–7) en que un hábito debe marcarse para cumplir
la meta de esa semana.
_Avoid_: Target, frequency, goal

**Check**:
La marca de que un hábito se hizo en un día concreto. Es binaria —existe o no—
y hay como máximo una por hábito y día.
_Avoid_: Entry, log, completion, tick

**Day**:
La fecha calendario en la zona horaria del servidor (`America/Merida`), en
formato `YYYY-MM-DD`. Es la unidad que agrupa checks.
_Avoid_: Timestamp, instant

**Week**:
La semana calendario de lunes a domingo. Es la ventana contra la que se mide la
cuota.
_Avoid_: Period, cycle

**Streak**:
Cantidad de semanas consecutivas cumplidas, contadas hacia atrás desde la semana
actual. La semana en curso no corta la racha hasta que termina; si al domingo no
se alcanzó la cuota, se corta. Una semana cumple cuando sus días marcados son
mayor o igual a la cuota; los días extra no se arrastran.
_Avoid_: Chain, run, combo

**Archived habit**:
Hábito retirado de la lista activa que conserva sus checks, rachas y
estadísticas. Reemplaza al borrado.
_Avoid_: Deleted, inactive
