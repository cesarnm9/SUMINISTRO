// This is a default template for the checklist based on the provided image
export const DEFAULT_CHECKLIST_TEMPLATE = [
  {
    section: "PREVISIÓN DE DEMANDA",
    problems: [
      "Inexistencia del forecast por parte equipo comercial.",
      "No hay unos datos de demanda \"oficiales\" por falta de fiabilidad del dato. Comercial trabaja con una, Producción con otra y Logística con otra.",
      "Cálculo del forecast poco metódico, por intuición",
      "Falta adherencia al forecast (ventas reales vs forecast) o directamente no se sigue",
      "Sobrestock /sobrecostes por incertidumbre en el forecast o falta de visibilidad"
    ]
  },
  {
    section: "PLANIFICACIÓN",
    problems: [
      "No hay planificación a largo plazo (proximos 3-6 meses), se trabaja de hoy para mañana",
      "Variabilidad. Semanas de elevadas horas extra y semanas de prescindir de recursos. Tanto en el departamento de Producción como en el de Logística",
      "Dificultades para evaluar el aprovechamiento de los recursos: mano de obra / maquinas tanto en Producción como en Logística",
      "Descoordinación de comercial (pedidos), planificación, aprovisionamiento, operaciones, transporte. No hay una reunión S&OP que coordine a todos los departamentos",
      "Proceso de planificación no estandarizado. (pedidos para \"ya\", ausencia de periodo congelado, pedidos con artículos sin parametrizar, constantes cambios del PDP,...)",
      "Bajo nivel de servicio. Entregas no en el día indicado y cantidad incompleta.",
      "Dificultades para hacer seguimiento del servicio (OTIF / % adherencia al plan) a cliente EXTERNO (cliente final) o INTERNO (entre departamentos, por ejemplo Logística recibe el material por parte de Producción cuando lo solicita)",
      "Elevados lead times desde que se recibe el pedido hasta que se entrega, poca competitividad en este aspecto",
      "Existen sobrecostes derivados de conseguir entregar a tiempo (transportes urgentes, pérdida de pedidos, horas extra,...)"
    ]
  },
  {
    section: "STOCKS",
    problems: [
      "Elevados niveles de stock-> problemas de falta de espacio, necesidad de varios almacenes",
      "Falta de criterio para evaluar si se tiene el stock estrictamente necesario",
      "Roturas de inventario, pérdida de pedidos",
      "Problemas de cash flow. Problemas de endeudamiento",
      "Poca fiabilidad del inventario, continuos ajustes de inventario,conteos ciclicos frecuentes, búsqueda de material por ubicaciones incorrectas...",
      "Problemas de obsoletos/ merma del almacén que puede suponer una partida importante en la cuenta de resultados",
      "BOM o escandallos sin definir o incorrectos"
    ]
  },
  {
    section: "RECEPCIÓN MATERIAL",
    problems: [
      "Picos y valles de trabajo. Días con saturación de camiones en la recepción o en horas puntuales y momentos de ociosidad por falta de camiones",
      "Zonas de recepción de carga o muelles saturados porque no hay control/ objetivos entre la descarga y la ubicación del material.",
      "Hay dificultades para evaluar los recursos necesarios en la recepción",
      "Falta de criterio para evaluar si se tiene los medios de manutención necesarios (carretillas, elevadores...)"
    ]
  },
  {
    section: "ALMACENES",
    problems: [
      "Falta de criterio para dimensionar y distribuir un almacén: nº zonas de recepción/carga, nº estanterías, tipo..",
      "No se conoce cuál es el \"tráfico\" del almacén, zonas más transitadas (zonas calientes)",
      "Falta de criterio para optimizar los flujos del almacén: reducir desplazamientos en preparación de pedidos, recepción /ubicación y expedición.",
      "Hay dobles manipulaciones (stocks incontrolados) por falta de espacio o necesidad de mover varios palet para acceder al palet deseado",
      "Preparación de pedidos muy manual \"con lápiz y papel\"",
      "Problemas asociados a la falta de un SGA: búsqueda de material al no tener una gestión por ubicaciones, no hay trazabilidad en los lotes, no se respeta el FIFO, se desconoce el stock por ubicación..."
    ]
  },
  {
    section: "LOGISTICA INTERNA",
    problems: [
      "Aprov a producción deficiente-> Paradas en las lineas de producción",
      "Problemas de espacio en las lineas de Producción por exceso de material.",
      "Hay dificultades para evaluar los recursos necesarios para el suministro de las lineas de Producción. En el caso de un centro de distribución para preparar los pedidos",
      "Costes elevados de movimientos entre almacenes",
      "Hay dificultades para evaluar los medios de manutención necesarios (carretillas, elevadores...)",
      "Hay problemas de seguridad derivados de los medios de manutención"
    ]
  },
  {
    section: "EXPEDICIÓN MATERIAL",
    problems: [
      "Seguimiento deficiente de pedidos, dificultad en saber el estado de un pedido al instante.",
      "Hay dificultades para evaluar los recursos necesarios (personal) en Expedición",
      "Falta de criterio para evaluar si se tiene los medios de manutención necesarios (carretillas, elevadores...)",
      "Picos y valles de trabajo. Días con saturación de camiones en la expedición o en horas puntuales y momentos de ociosidad por falta de camiones"
    ]
  },
  {
    section: "LOGÍSTICA DE DISTRIBUCIÓN",
    problems: [
      "No hay un proceso de optimización de rutas a tiendas/clientes (TMS) ya sea a través de un software o con herramientas excel",
      "Transportes de salida (outbound) con baja ocupación. No hay seguimiento del truck fulfillment",
      "Elevados gastos de transporte. Incluso transportes urgentes, doble chófer"
    ]
  }
];
