import { useEffect, useState, type ReactNode } from 'react';
import {
  X,
  CreditCard,
  Building2,
  FileText,
  Copy,
  Check,
  ExternalLink,
  ZoomIn,
  Smartphone,
  Landmark,
  ArrowRight,
  CalendarRange,
  Loader2,
  MailCheck,
} from 'lucide-react';
import type { CuotaPrograma } from '../data/planesComputacion';
import { obtenerCostosInformatica, type CostosInformatica, type MontoModalidad } from '../services/costosService';

export type TabGuiaPago = 'programa' | 'bancos' | 'modalidades' | 'tramites';
type TabId = TabGuiaPago;

export interface ModalGuiaPagoProps {
  abierto: boolean;
  onCerrar: () => void;
  tabInicial?: TabId;
  /**
   * Desde el asterisco (*) de un plan: solo el trámite de ese documento y dónde pagarlo.
   * Sin Modalidades de Pago, que son del curso y no del derecho de trámite.
   */
  soloTramite?: 'certificado' | 'constancia';
  /** Lo que cuesta la opción misma (programa, examen, convalidación o cursos): va en la primera pestaña */
  pago?: PagoDelPlan;
}

/** El pago principal de una opción, aparte del trámite de su documento */
export type PagoDelPlan = {
  nombre: string;
  titulo: string;
  subtitulo: string;
  /** La pestaña, entera y corta para el celular */
  etiqueta: string;
  corta: string;
} & (
  | { tipo: 'cuotas'; cuotas: CuotaPrograma[] }
  | { tipo: 'unico'; concepto: string; monto: string; pasos: string[] }
  | { tipo: 'modalidades'; resumen: string }
);

interface GuiaTab {
  id: TabId;
  etiqueta: string;
  /** Para el celular, donde las tres no caben enteras */
  corta: string;
  icono: typeof Building2;
}

// En orden del proceso: primero se programa el trámite y después se paga
const TABS: GuiaTab[] = [
  { id: 'tramites', etiqueta: 'Programar en el Campus', corta: 'Programar', icono: FileText },
  { id: 'bancos', etiqueta: 'Dónde pagar', corta: 'Pagar', icono: Building2 },
  { id: 'modalidades', etiqueta: 'Modalidades del curso', corta: 'Cursos', icono: CreditCard },
];

const soles = (monto: number) => `S/ ${monto.toFixed(2)}`;

const assetUrl = (path: string): string => {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${cleanBase}${cleanPath}`;
};

const URL_CAMPUS = 'https://campus.uss.edu.pe/CampusNet5/Login.aspx';
const CUENTA_SERVICIOS_BCP = '305-1552328-0-87';

interface TramiteDoc {
  id: string;
  nombre: string;
  tipo: 'constancia' | 'certificado';
  modalidad: 'digital' | 'impreso';
  precio: string;
  servicioCampus: string;
  imagen: string;
  detalle: string;
}

const TRAMITES_DOCS: TramiteDoc[] = [
  {
    id: 'const-dig',
    nombre: 'Constancia CIS Digital',
    tipo: 'constancia',
    modalidad: 'digital',
    precio: 'S/ 25.00',
    servicioCampus: 'CONSTANCIA CIS DIGITAL',
    imagen: assetUrl('assets/tramites/constancia_cis_digital.png'),
    detalle: 'Envía tu voucher a centros.empresariales@uss.edu.pe (emisión en 24h hábiles).',
  },
  {
    id: 'const-imp',
    nombre: 'Constancia CIS Impresa',
    tipo: 'constancia',
    modalidad: 'impreso',
    precio: 'S/ 30.00',
    servicioCampus: 'CONSTANCIA CIS IMPRESA',
    imagen: assetUrl('assets/tramites/constancia_cis_impreso.png'),
    detalle: 'Documento en físico para recoger en sede central (Elías Aguirre 933, Chiclayo).',
  },
  {
    id: 'cert-dig',
    nombre: 'Certificado CIS Digital',
    tipo: 'certificado',
    modalidad: 'digital',
    precio: 'S/ 35.00',
    servicioCampus: 'CERTIFICADO CIS DIGITAL',
    imagen: assetUrl('assets/tramites/certificado_cis_digital.png'),
    detalle: 'Certificado con horas y código QR institucional para validación.',
  },
  {
    id: 'cert-imp',
    nombre: 'Certificado CIS Impreso',
    tipo: 'certificado',
    modalidad: 'impreso',
    precio: 'S/ 40.00',
    servicioCampus: 'CERTIFICADO CIS IMPRESO',
    imagen: assetUrl('assets/tramites/certificado_cis_impreso.png'),
    detalle: 'Certificado oficial en cartulina membretada con sellos y firmas.',
  },
];

/** Los canales de la lámina oficial de pagos del Centro de Informática */
const CANALES: { icono: typeof Building2; titulo: string; detalle: string }[] = [
  { icono: CreditCard, titulo: 'Campus Virtual', detalle: 'Pago en línea con tarjeta Visa.' },
  { icono: Smartphone, titulo: 'App del BCP', detalle: 'Desde tu banca móvil, con tu código de estudiante.' },
  { icono: Landmark, titulo: 'Agente o agencia BCP o BBVA', detalle: 'Indica tu código de estudiante.' },
];

export default function ModalGuiaPago({
  abierto,
  onCerrar,
  tabInicial = 'tramites',
  soloTramite,
  pago,
}: ModalGuiaPagoProps) {
  const [tabElegida, setTabActiva] = useState<TabId>(tabInicial);
  const documento = soloTramite === 'constancia' ? 'de la constancia' : soloTramite === 'certificado' ? 'del certificado' : '';
  const tabTramite: GuiaTab = {
    ...TABS[0],
    etiqueta: soloTramite === 'constancia' ? 'Trámite de la constancia' : 'Trámite del certificado',
    corta: soloTramite === 'constancia' ? 'Constancia' : 'Certificado',
  };
  const tabsVisibles: GuiaTab[] = pago
    ? [
        { id: 'programa', etiqueta: pago.etiqueta, corta: pago.corta, icono: CalendarRange },
        ...(soloTramite ? [tabTramite] : []),
        TABS[1],
      ]
    : soloTramite
      ? TABS.filter((t) => t.id !== 'modalidades')
      : TABS;
  // Solo se numeran cuando siguen un orden: programar el trámite y luego pagarlo
  const numeradas = !!soloTramite && !pago;
  const tabActiva = tabsVisibles.some((t) => t.id === tabElegida) ? tabElegida : tabsVisibles[0].id;
  const tramitesVisibles = soloTramite ? TRAMITES_DOCS.filter((d) => d.tipo === soloTramite) : TRAMITES_DOCS;
  const [tramiteDocId, setTramiteDocId] = useState<string>(tramitesVisibles[0].id);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [imagenZoom, setImagenZoom] = useState<string | null>(null);

  useEffect(() => {
    if (abierto) {
      setTabActiva(tabInicial);
      setTramiteDocId((soloTramite ? TRAMITES_DOCS.filter((d) => d.tipo === soloTramite) : TRAMITES_DOCS)[0].id);
    }
  }, [abierto, tabInicial, soloTramite]);

  // Escape cierra primero la imagen ampliada; el fondo no se desplaza con la ventana abierta
  useEffect(() => {
    if (!abierto) return;
    const anteriorOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (imagenZoom) setImagenZoom(null);
      else onCerrar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = anteriorOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [abierto, imagenZoom, onCerrar]);

  if (!abierto) return null;

  const copiar = (texto: string) => {
    navigator.clipboard.writeText(texto);
    setCopiado(texto);
    setTimeout(() => setCopiado(null), 2000);
  };

  const tramite = tramitesVisibles.find((d) => d.id === tramiteDocId) ?? tramitesVisibles[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-pago-titulo"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-5"
      onClick={onCerrar}
    >
      <div
        className="gex-guia-pago relative bg-white w-full sm:max-w-3xl max-h-[94dvh] sm:max-h-[90dvh] rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl ring-1 ring-slate-900/10 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-4 sm:px-7 pt-4 sm:pt-6 flex items-start justify-between gap-2 sm:gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-uss-blue">Centro de Informática · USS</p>
            <h3 id="modal-pago-titulo" className="mt-1 text-lg sm:text-xl font-extrabold text-slate-900 leading-tight text-balance">
              {pago
                ? pago.titulo
                : soloTramite
                  ? `Cómo pagar el derecho de trámite ${documento}`
                  : 'Cómo pagar trámites y tasas'}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {pago
                ? pago.subtitulo
                : 'Primero lo programas en el Campus Virtual y luego lo pagas con tu código de estudiante.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="gex-btn w-11 h-11 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pestañas: numeradas cuando siguen el proceso del trámite */}
        <div className="px-3 sm:px-7 pt-3 shrink-0">
          <div className="flex gap-1 p-1 rounded-xl bg-slate-100" role="tablist">
            {tabsVisibles.map((t, i) => {
              const Icono = t.icono;
              const activo = tabActiva === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activo}
                  onClick={() => setTabActiva(t.id)}
                  className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 min-h-11 px-1 sm:px-3 rounded-lg text-xs xs:text-sm font-semibold transition cursor-pointer ${
                    activo ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {numeradas ? (
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                        activo ? 'bg-uss-blue text-white' : 'bg-slate-300 text-white'
                      }`}
                    >
                      {i + 1}
                    </span>
                  ) : (
                    <Icono className="hidden md:block w-4 h-4 shrink-0" />
                  )}
                  <span className="md:hidden">{t.corta}</span>
                  <span className="hidden md:inline">{t.etiqueta}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Contenido */}
        <div key={tabActiva} className="gex-guia-contenido min-h-0 px-4 sm:px-7 py-5 overflow-y-auto overscroll-contain flex-1 [overflow-wrap:anywhere]">
          {tabActiva === 'programa' && pago && (
            <div className="space-y-6">
              {pago.tipo === 'cuotas' && <CuotasPrograma nombre={pago.nombre} cuotas={pago.cuotas} />}
              {pago.tipo === 'unico' && <PagoUnico concepto={pago.concepto} monto={pago.monto} pasos={pago.pasos} />}
              {pago.tipo === 'modalidades' && <ModalidadesCursos resumen={pago.resumen} />}

              <button
                type="button"
                onClick={() => setTabActiva(soloTramite ? 'tramites' : 'bancos')}
                className="gex-btn w-full h-11 rounded-xl bg-uss-blue hover:bg-[#002266] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {soloTramite ? `Ver el trámite ${documento}` : 'Ver dónde pagar'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {tabActiva === 'tramites' && (
            <div className="space-y-6">
              <section>
                <h4 className="text-sm font-bold text-slate-900">Elige el formato</h4>
                <div
                  role="radiogroup"
                  className={`mt-2.5 grid gap-2.5 ${tramitesVisibles.length > 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}
                >
                  {tramitesVisibles.map((doc) => {
                    const elegido = doc.id === tramite.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        role="radio"
                        aria-checked={elegido}
                        onClick={() => setTramiteDocId(doc.id)}
                        className={`relative text-left rounded-xl border p-3.5 transition cursor-pointer ${
                          elegido
                            ? 'border-uss-blue bg-blue-50/50 ring-1 ring-uss-blue'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <span className="text-sm font-bold text-slate-900">
                            {soloTramite ? (doc.modalidad === 'digital' ? 'Digital' : 'Impreso') : doc.nombre}
                          </span>
                          <span className="text-sm font-extrabold text-slate-900 tabular-nums whitespace-nowrap">{doc.precio}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 leading-snug">{doc.detalle}</p>
                        {elegido && (
                          <span className="absolute -top-2 right-2 w-5 h-5 rounded-full bg-uss-blue text-white flex items-center justify-center">
                            <Check className="w-3 h-3" strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <h4 className="text-sm font-bold text-slate-900">Prográmalo en el Campus Virtual</h4>
                <ol className="mt-3 space-y-3">
                  <Paso n={1}>
                    Ingresa a{' '}
                    <a
                      href={URL_CAMPUS}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-uss-blue hover:underline inline-flex items-center gap-1"
                    >
                      campus.uss.edu.pe
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>{' '}
                    con tu cuenta.
                  </Paso>
                  <Paso n={2}>
                    Abre <strong className="font-semibold text-slate-900">Trámites</strong> y luego{' '}
                    <strong className="font-semibold text-slate-900">Programación de servicios</strong>.
                  </Paso>
                  <Paso n={3}>
                    <span>En Servicio elige</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-2">
                      <code className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[13px] font-semibold text-slate-900">
                        {tramite.servicioCampus}
                      </code>
                      <BotonCopiar copiado={copiado === tramite.servicioCampus} onClick={() => copiar(tramite.servicioCampus)} />
                    </span>
                    <span className="mt-1.5 block">
                      Deja la cantidad en 1. El importe debe ser{' '}
                      <span className="whitespace-nowrap font-semibold text-slate-900">{tramite.precio}</span>.
                    </span>
                  </Paso>
                  <Paso n={4}>
                    Pulsa <strong className="font-semibold text-slate-900">Programar</strong>: el monto pasa a tu Estado de
                    Cuenta y ya puedes pagarlo.
                  </Paso>
                </ol>
              </section>

              <section>
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">Así se ve en el Campus</h4>
                  <button
                    type="button"
                    onClick={() => setImagenZoom(tramite.imagen)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-uss-blue hover:underline cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    Ampliar
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setImagenZoom(tramite.imagen)}
                  className="mt-2.5 block w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50 cursor-zoom-in"
                  aria-label="Ampliar la captura del Campus Virtual"
                >
                  <img
                    src={tramite.imagen}
                    alt={`Programación de servicios del Campus Virtual con ${tramite.servicioCampus} elegido`}
                    className="w-full h-auto max-h-64 object-contain"
                  />
                </button>
              </section>

              {soloTramite && (
                <button
                  type="button"
                  onClick={() => setTabActiva('bancos')}
                  className="gex-btn w-full h-11 rounded-xl bg-uss-blue hover:bg-[#002266] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  Ver dónde pagar
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {tabActiva === 'bancos' && (
            <div className="space-y-6">
              {pago && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950">
                  <MailCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">
                    Para realizar el pago, primero se procederá con la revisión de la documentación presentada. De encontrarse todo conforme, se le notificará mediante correo electrónico para que pueda efectuar el pago correspondiente y, posteriormente, proceder con la convalidación.
                  </p>
                </div>
              )}

              <section>
                <h4 className="text-sm font-bold text-slate-900">Paga en cualquiera de estos canales</h4>
                <p className="mt-1 text-sm text-slate-500">
                  {pago
                    ? 'Cada pago aparece en tu Estado de Cuenta cuando ya está programado.'
                    : soloTramite
                      ? `Cuando ya lo programaste, el pago ${documento} aparece en tu Estado de Cuenta.`
                      : 'Cuando ya lo programaste, el pago aparece en tu Estado de Cuenta.'}
                </p>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {CANALES.map(({ icono: Icono, titulo, detalle }) => (
                    <li key={titulo} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5">
                      <span className="w-9 h-9 rounded-lg bg-blue-50 text-uss-blue flex items-center justify-center shrink-0">
                        <Icono className="w-[18px] h-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">{titulo}</p>
                        <p className="text-xs text-slate-500 leading-snug mt-0.5">{detalle}</p>
                      </div>
                    </li>
                  ))}
                  <li className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5">
                    <span className="w-9 h-9 rounded-lg bg-blue-50 text-uss-blue flex items-center justify-center shrink-0">
                      <Building2 className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">Servicios programables BCP</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">{CUENTA_SERVICIOS_BCP}</span>
                        <BotonCopiar copiado={copiado === CUENTA_SERVICIOS_BCP} onClick={() => copiar(CUENTA_SERVICIOS_BCP)} />
                      </p>
                    </div>
                  </li>
                </ul>
              </section>

              <section className="rounded-xl bg-slate-50 p-4">
                <h4 className="text-sm font-bold text-slate-900">Al pagar</h4>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                  <li className="flex gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    Revisa que el comprobante tenga tu nombre y el concepto que estás pagando.
                  </li>
                  <li className="flex gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    Guarda tu voucher hasta recibir tu documento.
                  </li>
                </ul>
              </section>
            </div>
          )}

          {tabActiva === 'modalidades' && (
            <div className="space-y-6">
              <ModalidadesCursos resumen="Modalidades de pago de los cursos del Centro de Informática" />
            </div>
          )}
        </div>

        {/* Pie */}
        <div className="px-4 sm:px-7 py-3 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500">Programa y paga siempre desde tu propia cuenta del Campus Virtual.</p>
          <button
            type="button"
            onClick={onCerrar}
            className="gex-btn h-11 px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>
      </div>

      {/* Captura ampliada */}
      {imagenZoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Imagen ampliada"
          className="fixed inset-0 z-60 bg-black/85 flex items-center justify-center p-3 sm:p-8"
          onClick={(e) => {
            e.stopPropagation();
            setImagenZoom(null);
          }}
        >
          <button
            type="button"
            onClick={() => setImagenZoom(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            aria-label="Cerrar imagen ampliada"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={imagenZoom}
            alt=""
            className="max-h-[88vh] max-w-full rounded-lg shadow-2xl object-contain bg-white"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

function Paso({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
        {n}
      </span>
      <div className="text-sm text-slate-700 leading-relaxed pt-0.5 min-w-0">{children}</div>
    </li>
  );
}

function BotonCopiar({ copiado, onClick }: { copiado: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 text-xs font-semibold text-uss-blue hover:text-blue-800 cursor-pointer"
    >
      {copiado ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      {copiado ? 'Copiado' : 'Copiar'}
    </button>
  );
}

function Nota({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
      <span>{children}</span>
    </li>
  );
}

/** GEX: cuotas fijas con su fecha, programadas por Finanzas */
function CuotasPrograma({ nombre, cuotas }: { nombre: string; cuotas: CuotaPrograma[] }) {
  const total = cuotas.reduce((suma, c) => suma + c.monto, 0);
  return (
    <>
      <section>
        <h4 className="text-sm font-bold text-slate-900">
          {nombre}: {soles(total)} en {cuotas.length} cuotas
        </h4>
        <div className="mt-3 rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-xs xs:text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th scope="col" className="text-left font-semibold px-2 xs:px-4 py-2.5">Cuota</th>
                <th scope="col" className="text-left font-semibold px-2 xs:px-4 py-2.5">Vence</th>
                <th scope="col" className="text-right font-semibold px-2 xs:px-4 py-2.5">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cuotas.map((c) => (
                <tr key={c.numero}>
                  <td className="px-2 xs:px-4 py-3 font-semibold text-slate-900">Cuota {c.numero}</td>
                  <td className="px-2 xs:px-4 py-3 text-slate-600">{c.vence}</td>
                  <td className="px-2 xs:px-4 py-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">{soles(c.monto)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-slate-200 bg-slate-50">
              <tr>
                <td colSpan={2} className="px-2 xs:px-4 py-3 font-bold text-slate-900">Total</td>
                <td className="px-2 xs:px-4 py-3 text-right font-extrabold text-uss-blue tabular-nums whitespace-nowrap">{soles(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">Sin descuentos: el precio ya está rebajado.</p>
      </section>

      <section className="rounded-xl bg-slate-50 p-4">
        <h4 className="text-sm font-bold text-slate-900">Cómo se pagan</h4>
        <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
          <Nota>Las cuotas las programa Finanzas del Estudiante cuando te inscribes: no las programas tú en el Campus.</Nota>
          <Nota>Cuando aparezcan en tu Estado de Cuenta, págalas en cualquiera de los canales autorizados.</Nota>
        </ul>
      </section>
    </>
  );
}

/** Validación y convalidación: un solo pago, que se programa en un paso del proceso */
function PagoUnico({ concepto, monto, pasos }: { concepto: string; monto: string; pasos: string[] }) {
  return (
    <>
      <section className="rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500">Lo que pagas</p>
          <p className="mt-0.5 text-sm font-bold text-slate-900">{concepto}</p>
        </div>
        <p className="text-xl font-extrabold text-uss-blue tabular-nums whitespace-nowrap">{monto}</p>
      </section>

      {pasos.length > 0 && (
        <section>
          <h4 className="text-sm font-bold text-slate-900">En qué momento del proceso</h4>
          <ol className="mt-3 space-y-3">
            {pasos.map((paso, i) => (
              <Paso key={i} n={i + 1}>
                {paso}
              </Paso>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

const montoTexto = (m: MontoModalidad, cuotas: number) =>
  cuotas > 1 ? `${cuotas} × ${soles(m.cuota)}` : soles(m.total);

/** PROTECH: las tarifas y modalidades que rigen hoy, de la misma API que usa el chatbot */
function ModalidadesCursos({ resumen }: { resumen: string }) {
  const [costos, setCostos] = useState<CostosInformatica | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    obtenerCostosInformatica()
      .then((c) => vigente && setCostos(c))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, []);

  if (error) {
    return (
      <section className="rounded-xl border border-slate-200 p-4 text-sm text-slate-600">
        No pudimos cargar las tarifas vigentes. Escríbenos al WhatsApp del Centro de Informática y te las confirmamos.
      </section>
    );
  }
  if (!costos) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        Cargando las tarifas vigentes…
      </p>
    );
  }

  const ruta = costos.tarifas.find((t) => t.id === 'ruta');
  const taller = costos.tarifas.find((t) => t.id === 'taller');
  const modalidades = costos.modalidades.filter((m) => m.aplicaA.includes('ruta') || m.aplicaA.includes('taller'));

  return (
    <>
      <section>
        <h4 className="text-sm font-bold text-slate-900">{resumen}</h4>
        <div className="mt-3 rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-xs xs:text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th scope="col" className="text-left font-semibold px-2 xs:px-4 py-2.5">Precio regular</th>
                <th scope="col" className="text-right font-semibold px-2 xs:px-4 py-2.5">Chiclayo</th>
                <th scope="col" className="text-right font-semibold px-2 xs:px-4 py-2.5">Filiales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[ruta && { ...ruta, nombre: 'Cada curso de la ruta' }, taller && { ...taller, nombre: 'Taller de certificación' }]
                .filter((t): t is NonNullable<typeof t> => !!t)
                .map((t) => (
                  <tr key={t.id}>
                    <td className="px-2 xs:px-4 py-3 font-semibold text-slate-900">{t.nombre}</td>
                    <td className="px-2 xs:px-4 py-3 text-right tabular-nums whitespace-nowrap text-slate-900">{soles(t.chiclayo)}</td>
                    <td className="px-2 xs:px-4 py-3 text-right tabular-nums whitespace-nowrap text-slate-900">
                      {t.filial > 0 ? soles(t.filial) : 'No se dicta'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h4 className="text-sm font-bold text-slate-900">
          {costos.promocion ? costos.promocion.titulo : 'Modalidades de pago'}
        </h4>
        <div className="mt-3 space-y-2.5">
          {modalidades.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-900">{m.nombre}</p>
              {m.descripcion && <p className="mt-0.5 text-xs text-slate-500">{m.descripcion}</p>}
              <dl className="mt-3 grid gap-2 sm:grid-cols-2 text-sm">
                {(['ruta', 'taller'] as const)
                  .filter((id) => m.aplicaA.includes(id) && m.montos[id])
                  .map((id) => {
                    const montos = m.montos[id];
                    return (
                      <div key={id} className="rounded-lg bg-slate-50 px-3 py-2">
                        <dt className="text-xs text-slate-500">{id === 'ruta' ? 'Por curso' : 'Taller'}</dt>
                        <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                          {montos.chiclayo ? `${montoTexto(montos.chiclayo, m.cuotas)} Chiclayo` : 'No aplica en Chiclayo'}
                          {montos.filial && (
                            <span className="block text-slate-600 font-medium">{montoTexto(montos.filial, m.cuotas)} filiales</span>
                          )}
                        </dd>
                      </div>
                    );
                  })}
              </dl>
            </div>
          ))}
        </div>
      </section>

      {costos.condiciones.length > 0 && (
        <section className="rounded-xl bg-slate-50 p-4">
          <h4 className="text-sm font-bold text-slate-900">Antes de programar</h4>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
            {costos.condiciones.map((c) => (
              <Nota key={c}>{c}</Nota>
            ))}
            <Nota>Los talleres de certificación se pagan en un solo pago.</Nota>
          </ul>
        </section>
      )}
    </>
  );
}
