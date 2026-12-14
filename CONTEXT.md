# Contexto del dominio

Control de qué guardias civiles han hecho las prácticas de tiro y patio de cada Actividad, a
partir del Excel que llega cada mes. Lo mantiene la skill `/domain-modeling`: cada término se
define una vez y el código, las issues y los tests usan exactamente esa palabra.

## Personas y unidades

**Agente**:
Persona del personal que tiene que hacer las prácticas. Se identifica por su TIP. Su Unidad
actual es la de su Sesión más reciente. Al consultar una Actividad, es la de su Sesión más
reciente dentro de esa Actividad: con ella se decide si es Burocrático y se filtra por Unidad.
Sus apellidos, nombre y Empleo salen del Excel, salvo los que la persona haya corregido a mano
(«Editar datos»): esos mandan y el Excel ya no los cambia hasta que se vuelve a su valor. El TIP
no se edita: un TIP mal escrito se corrige con una Equivalencia de TIP.
_Evitar_: usuario, guardia, persona

**Agente manual**:
Agente que la persona da de alta desde la app, sin Excel, con al menos una Sesión manual: esa
Sesión decide en qué Actividad está. Después es un Agente como cualquier otro: si un Excel lo
trae, mandan los datos del Excel.
_Evitar_: perfil, alta manual de usuario

**TIP**:
Identificador de un Agente. Se guarda normalizado: en mayúsculas y sin guiones ni espacios.
_Evitar_: DNI, código

**Equivalencia de TIP**:
Regla que la persona confirma una vez y que declara que un TIP erróneo del Excel corresponde
al TIP de un Agente. Se aplica en todas las importaciones siguientes.
_Evitar_: alias, fusión

**TIP dudoso**:
Caso que la importación pregunta antes de confirmar: el mismo nombre con dos TIP distintos, o
el mismo TIP con dos nombres distintos, dentro del Excel o frente a los Agentes guardados. Los
nombres se comparan enteros (apellidos y nombre juntos), sin tildes, signos ni espacios de más
y con `Mª` como `MARIA`. Cada decisión se recuerda: la fusión como Equivalencia de TIP y el
resto como caso revisado, para no volver a preguntarlo.

**Empleo**:
Rango del Agente tal como viene en el Excel (GC, CABO 1º, SGTO…). Es informativo: no
interviene en ninguna regla.
_Evitar_: categoría, rango

**Unidad**:
Destino al que pertenece un Agente (NUS, SSM, USECIC, CINOLÓGICO, SEPRONA, AUTOMOVILISMO,
GEDEX, UHEL, I.ARMAS, GATI). Cada una tiene un nombre canónico y los alias con los que aparece
en el Excel (CINO, CINOLO, AUTO, AUTOMOVILISO…).
_Evitar_: destino, grupo

**Burocrático**:
Colectivo de Unidades (I.ARMAS, GATI) cuya única obligación es el tiro.
_Evitar_: administrativo

## Prácticas

**Práctica**:
Cada una de las categorías de jornada: tiro, patio o extensible.
_Evitar_: actividad, ejercicio, tipo

**Práctica obligatoria**:
Práctica que un Agente tiene que completar en cada Actividad: tiro y patio, o solo tiro si
es Burocrático.

**Extensible**:
Práctica adicional que solo se hace en viernes. No es obligatoria y no cuenta para dejar de
estar Pendiente.

**Sesión**:
La asistencia de un Agente a una Práctica en una fecha concreta, en una Unidad. Una Sesión
anulada en el Excel no existe.
_Evitar_: jornada, asistencia, registro

**Sesión eliminada**:
Sesión que la persona ha quitado a mano desde la app. Se identifica por Agente, fecha y
Práctica, y no vuelve a entrar en las importaciones siguientes aunque siga en el Excel, hasta
que la persona la recupere.
_Evitar_: Sesión anulada (esa la anula el propio Excel)

**Sesión manual**:
Sesión que la persona añade desde la app, de un Agente que ya existe. Ninguna importación la
toca; si el Excel trae después la misma (Agente, Práctica y fecha), queda una sola. Modificar
una Sesión del Excel es eliminarla y añadir la corregida como Sesión manual.

**Actividad**:
Periodo en el que cada Agente tiene que completar sus Prácticas obligatorias. Hay dos al año:
la 1ª, de febrero a junio, y la 2ª, de septiembre a enero del año siguiente (la «2ª Actividad
2026» acaba en enero de 2027). En julio y agosto no hay Actividad.
_Evitar_: campaña, semestre, periodo

**Año de Actividades**:
La 1ª y la 2ª Actividad de un mismo año juntas: el «total 2026» abarca de febrero de 2026 a
enero de 2027. No es el año natural.
_Evitar_: año natural, ejercicio

**Pendiente**:
Agente que tiene alguna Sesión en la Actividad, pero le falta alguna de sus Prácticas
obligatorias. Quien no tiene ninguna Sesión no aparece en el Excel, así que no se puede
saber si está pendiente.
_Evitar_: incompleto, en falta

**Sin Sesiones**:
Agente que tiene Sesiones en Actividades anteriores, pero ninguna en la Actividad que se
consulta. Es distinto de Pendiente, y quien está de Baja no aparece. Su Unidad es
la de su Sesión más reciente en las Actividades anteriores a la consultada; las posteriores no
cuentan.

**Baja**:
Periodo, con fecha desde y fecha hasta opcional, en el que un Agente no tiene que hacer las
prácticas. En las Actividades que caen dentro no sale como Pendiente ni en Sin Sesiones, no
cuenta en las cifras frente a Presentes y aparece con la etiqueta «De baja». Conserva su
historial. Sustituye al antiguo Descarte.
_Evitar_: Descarte, inactivo

**Agente borrado**:
Agente que la persona ha quitado de la app porque no debería estar (por ejemplo, figura por
error). Desaparece con sus Sesiones y no vuelve a entrar en las importaciones siguientes hasta
que la persona lo recupere. Para quien está pero no tiene que hacer las prácticas se usa la Baja.
_Evitar_: baja, Descarte

**Convocado**:
Agente que figura en el Cuadrante para una Práctica en una fecha. No equivale a haberla hecho.
(Quien figura en el Anexo de Extensible sí la ha hecho.)

## Excel mensual

**Cuadrante**:
La pestaña del mes en el Excel: los Agentes convocados a cada Sesión del mes y las plazas que
quedan libres. No acredita que una Sesión se haya hecho. El mes y el año los da su título, no
las fechas de las celdas.
_Evitar_: planificación, anexo

**Registro de Unidad**:
La pestaña de cada Unidad en el Excel: acumula las Sesiones hechas a lo largo del año. Junto
con las Sesiones manuales, es lo único que acredita que una Sesión se ha hecho.
_Evitar_: hoja de unidad, histórico

**Anexo de Extensible**:
La pestaña EXTENSIBLE del Excel mensual («PERSONAL ASISTENTE JORNADAS EXTENSIBLE»): los Agentes
que han hecho la Extensible del mes y las plazas que quedan libres. Cada Agente que figura es una
Sesión de Extensible, del día de la fila o, si el Anexo no dice el día, solo del mes.
_Evitar_: Anexo VI, Cuadrante de Extensible

**Catálogo**:
Número de puestos de una Unidad. Sale de la tabla del Cuadrante, salvo que la persona lo haya
corregido a mano: entonces manda su valor y el Excel ya no lo cambia.

**Presentes**:
Número de Agentes de una Unidad que están en activo. Sale de la tabla del Cuadrante y se puede
corregir a mano igual que el Catálogo.
