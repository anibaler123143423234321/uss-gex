import { useState, type FormEvent } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import type { EstudianteGEX } from '../types/estudiante';
import type { GexPortalConfig } from '../services/gexConfigService';
import { accesoService, identificadorValido } from '../services/accesoService';

interface Props {
  /** «portada»: sobre el azul del hero. «clara»: dentro del formulario de registro. */
  variante: 'portada' | 'clara';
  onEntrar: (estudiante: EstudianteGEX) => void;
  config?: GexPortalConfig;
  inputId?: string;
}

/**
 * Entrada directa al portal con el código universitario o el correo institucional exactos.
 * (Verificación por código de 6 dígitos desactivada temporalmente.)
 */
export default function AccesoGex({ variante, onEntrar, config, inputId = 'gex-identificador' }: Props) {
  const [identificador, setIdentificador] = useState('');
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState('');
  const enPortada = variante === 'portada';

  // Si el panel apaga una de las dos formas, el campo pide solo la otra (con las dos apagadas, ambas)
  const porCodigo = config?.searchByCode !== false || config?.searchByEmail === false;
  const porCorreo = config?.searchByEmail !== false || config?.searchByCode === false;
  const queEscribir =
    porCodigo && porCorreo ? 'tu código universitario o tu correo institucional' : porCodigo ? 'tu código universitario' : 'tu correo institucional';

  const entrar = async (valor: string) => {
    const limpio = valor.trim().toLowerCase();
    const esCorreo = limpio.includes('@');
    if (!identificadorValido(limpio) || (esCorreo && !porCorreo) || (!esCorreo && !porCodigo)) {
      setError(
        esCorreo
          ? 'Escribe tu correo institucional completo, el que termina en @uss.edu.pe.'
          : `Escribe ${queEscribir} completo${porCodigo ? '. El código son solo números, como 2251804844' : ''}.`
      );
      return;
    }
    setTrabajando(true);
    setError('');
    try {
      const estudiante = await accesoService.ingresar(limpio);
      onEntrar(estudiante);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTrabajando(false);
    }
  };

  const estilos = enPortada
    ? {
        etiqueta: 'block text-sm font-semibold text-white mb-2',
        input:
          'w-full h-14 sm:h-16 px-4 rounded-xl border-2 border-white bg-white text-base text-slate-900 placeholder:text-slate-500 focus:border-uss-blue focus:ring-4 focus:ring-[#ffc53d] outline-none transition-[box-shadow,border-color]',
        boton:
          'gex-btn shrink-0 h-14 sm:h-16 px-6 rounded-xl bg-[#ffc53d] hover:bg-[#ffd36b] text-[#0b1630] text-base font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-wait',
        error: 'text-amber-200',
      }
    : {
        etiqueta: 'block text-sm font-semibold text-slate-800 mb-1',
        input:
          'w-full h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-uss-blue focus:ring-2 focus:ring-uss-blue/20',
        boton:
          'gex-btn shrink-0 h-11 px-4 rounded-xl bg-uss-blue hover:bg-[#062a80] text-white text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-wait',
        error: 'text-red-700',
      };

  const avisoError = error && (
    <p role="alert" className={`mt-2.5 flex items-start gap-1.5 text-sm font-medium ${estilos.error}`}>
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <span>{error}</span>
    </p>
  );

  return (
    <form
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        entrar(identificador);
      }}
      className="w-full"
    >
      <label htmlFor={inputId} className={estilos.etiqueta}>
        {enPortada
          ? config?.labelAcceso || 'Entra con tu código o tu correo institucional'
          : 'Ingresa tu código o correo institucional'}
      </label>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          id={inputId}
          type="text"
          value={identificador}
          onChange={(e) => {
            setIdentificador(e.target.value.replace(/\s/g, ''));
            if (error) setError('');
          }}
          placeholder={porCodigo && porCorreo ? 'Código o correo @uss.edu.pe' : porCodigo ? 'Código universitario' : 'Correo @uss.edu.pe'}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={80}
          aria-invalid={Boolean(error)}
          className={`flex-1 min-w-0 ${estilos.input}`}
        />
        <button type="submit" disabled={trabajando} className={estilos.boton}>
          {trabajando && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {trabajando ? 'Entrando…' : 'Entrar'}
        </button>
      </div>
      {avisoError}
    </form>
  );
}
