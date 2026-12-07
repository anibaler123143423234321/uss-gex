import { baseApi } from './accesoService';

/** Tarifas y modalidades de pago de Informática que rigen hoy (hora de Lima), las mismas del chatbot */
export interface MontoModalidad {
  total: number;
  cuota: number;
}

export interface ModalidadPago {
  id: string;
  nombre: string;
  tipo: string;
  cuotas: number;
  ajuste: number;
  descripcion: string;
  aplicaA: string[];
  montos: Record<string, { chiclayo: MontoModalidad | null; filial: MontoModalidad | null }>;
}

export interface CostosInformatica {
  promocion: { titulo: string; inicio: string; fin: string } | null;
  tarifas: { id: string; nombre: string; chiclayo: number; filial: number }[];
  modalidades: ModalidadPago[];
  condiciones: string[];
}

export async function obtenerCostosInformatica(): Promise<CostosInformatica> {
  const res = await fetch(`${baseApi()}/api/costos/informatica`);
  if (!res.ok) throw new Error(`No se pudieron leer las tarifas (${res.status})`);
  const json = (await res.json()) as { success?: boolean; data?: CostosInformatica };
  if (!json.success || !json.data) throw new Error('Respuesta sin tarifas');
  return json.data;
}
