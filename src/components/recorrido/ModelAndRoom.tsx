import React, { useEffect, useRef, useState } from 'react';
import { PROJECTS } from '../../data/portfolioData';
import { projectPath } from '../../data/routes';
import { Project } from '../../types/portfolio';
import { isRenderUrl } from '../../utils/mediaKind';
import { isPlainClick, nearViewport, scrollToProgress, startLoop } from '../../utils/scroll';
import type { ModelScene } from './maqueta';

interface ModelAndRoomProps {
  onSelectProject: (project: Project) => void;
  paused?: boolean;
}

/** Obras de la sala: las que no salen a pantalla completa más arriba. */
const ROOM: { id: string; image?: string }[] = [
  { id: 'urgencias-torre-europa' },
  { id: 'quinta-san-francisco', image: '/obras/quinta-san-francisco/qsf-03-voladizo-crepusculo.webp' },
  { id: 'remanso-livita' },
  { id: 'tienda-restaurante' },
  { id: 'torre-el-rosal-p10' },
  { id: 'urgencias-la-candelaria' },
  { id: 'mundo-mar', image: '/obras/mundo-mar/mm-03-recepcion-curva.webp' },
  { id: 'torre-el-rosal-p6' },
];

const WORKS = ROOM.flatMap(({ id, image }) => {
  const project = PROJECTS.find((p) => p.id === id);
  return project ? [{ project, image: image ?? project.heroImage }] : [];
});

/** El proceso, etapa a etapa. Los servicios se cuentan más abajo, en ServicesSection. */
const PHASES = [
  { title: 'Del terreno a la entrega', text: 'Baje y vea cómo se levanta un edificio. Maqueta ilustrativa.' },
  { title: 'Primero, el terreno', text: 'Antes de construir se estudian su vocación y la factibilidad técnica y económica.' },
  { title: 'Después, la estructura', text: 'Concreto armado y metal, con control de calidad e inspección técnica continua.' },
  { title: 'La fachada le da carácter', text: 'Acabados de alto nivel y detalles de arquitectura, supervisados en obra.' },
  { title: 'Y un día se encienden las luces', text: 'La maqueta termina aquí. Siga bajando para ver más obras reales.' },
];
/** Etapa de la maqueta y punto del recorrido al que lleva su botón. */
const LEVELS = [
  { label: 'Terreno', at: 0.22 },
  { label: 'Estructura', at: 0.45 },
  { label: 'Fachada', at: 0.7 },
  { label: 'Entrega', at: 0.97 },
];

/**
 * El proceso de obra contado con una maqueta que se construye al bajar y, a continuación, una sala con
 * más obras. Las dos escenas comparten un lienzo WebGL; three.js solo se descarga al acercarse.
 * Si no hay WebGL o falla la descarga, queda una versión estática con el mismo contenido.
 */
export const ModelAndRoom: React.FC<ModelAndRoomProps> = ({ onSelectProject, paused = false }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const servicesRef = useRef<HTMLElement>(null);
  const roomRef = useRef<HTMLElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const phaseRefs = useRef<(HTMLDivElement | null)[]>([]);
  const levelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [isStatic, setIsStatic] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onSelectRef = useRef(onSelectProject);
  onSelectRef.current = onSelectProject;

  const roomStopRef = useRef((index: number, count: number) => index / (count - 1));

  useEffect(() => {
    const root = rootRef.current!;
    const canvas = canvasRef.current!;
    let scene: ModelScene | null = null;
    let maqueta: typeof import('./maqueta') | null = null;
    let requested = false;
    let failed = false;
    let disposed = false;
    const giveUp = () => {
      if (!disposed) setIsStatic(true);
    };
    const fail = (error: unknown) => {
      failed = true;
      console.warn('No se pudo mostrar la maqueta 3D:', error);
      giveUp();
    };
    canvas.addEventListener('webglcontextlost', giveUp);

    let lastY = window.scrollY;
    let stillSince = 0;
    const stop = startLoop((dt, t) => {
      if (pausedRef.current) return;
      if (window.scrollY !== lastY) {
        lastY = window.scrollY;
        stillSince = t;
      }
      // three.js se descarga con tiempo. Montar la escena ocupa el procesador unas décimas: se hace en
      // una pausa del desplazamiento o, si no la hay, poco antes de llegar.
      const still = t - stillSince;
      if (!requested && nearViewport(root, window.innerHeight * 9)) {
        requested = true;
        import('./maqueta').then((module) => { maqueta = module; }, fail);
      }
      if (maqueta && !scene && !failed && (still > 0.3 || nearViewport(root, window.innerHeight * 2))) {
        try {
          roomStopRef.current = maqueta.roomStop;
          scene = maqueta.createModelScene({
            canvas,
            services: servicesRef.current!,
            room: roomRef.current!,
            caption: captionRef.current!,
            phases: phaseRefs.current.filter((el) => el !== null),
            levels: levelRefs.current.filter((el) => el !== null),
            images: WORKS.map((w) => w.image),
            onActive: setActive,
            onPick: (index) => onSelectRef.current(WORKS[index].project),
          });
        } catch (error) {
          fail(error);
        }
        return;
      }
      scene?.frame(dt, t, still > 0.12);
    });

    return () => {
      disposed = true;
      stop();
      canvas.removeEventListener('webglcontextlost', giveUp);
      scene?.dispose();
    };
  }, []);

  const current = WORKS[active];
  const openWork = (event: React.MouseEvent, project: Project) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    onSelectProject(project);
  };

  return (
    <div ref={rootRef} className={`rec-3d ${isStatic ? 'is-static' : ''}`}>
      <canvas ref={canvasRef} aria-hidden="true" className="rec-3d-canvas" />

      <section ref={servicesRef} id="proceso" data-tone={isStatic ? 'night' : 'dark'} aria-label="Cómo se construye" className="rec-services">
        <div className="rec-stage">
          {PHASES.map(({ title, text }, index) => (
            <div key={title} ref={(el) => { phaseRefs.current[index] = el; }} className="rec-phase">
              <h2 className="rec-title rec-title--phase">{title}</h2>
              <p className="rec-lead">{text}</p>
            </div>
          ))}
          <div role="group" aria-label="Etapas de la obra" className="rec-levels">
            {LEVELS.map(({ label, at }, index) => (
              <button
                key={label}
                type="button"
                ref={(el) => { levelRefs.current[index] = el; }}
                onClick={() => servicesRef.current && scrollToProgress(servicesRef.current, at)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section ref={roomRef} id="sala" data-tone={isStatic ? 'night' : 'dark'} aria-label="Más obras" className="rec-room">
        <div className="rec-stage">
          <div ref={captionRef} className="rec-room-caption">
            <h2 aria-live="polite" className="rec-title rec-title--room">{current.project.title}</h2>
            <div>
              <p className="rec-facts">
                <span>{current.project.location}</span>
                <span>{current.project.area}</span>
                <span>{isRenderUrl(current.image) ? `${current.project.status}. Imagen: render` : current.project.status}</span>
              </p>
              <a href={projectPath(current.project.id)} onClick={(event) => openWork(event, current.project)} className="rec-cta rec-cta--light mt-4">
                Ver la obra
              </a>
            </div>
          </div>
          <div role="group" aria-label="Ir a una obra" className="rec-room-nav">
            {WORKS.map(({ project }, index) => (
              <button
                key={project.id}
                type="button"
                aria-current={index === active || undefined}
                onClick={() => roomRef.current && scrollToProgress(roomRef.current, roomStopRef.current(index, WORKS.length))}
              >
                <span>{project.title}</span>
              </button>
            ))}
          </div>
          {/* Los ocho enlaces en el HTML: para buscadores y para la versión estática. */}
          <ul className="rec-room-list">
            {WORKS.map(({ project }) => (
              <li key={project.id}>
                <a href={projectPath(project.id)} onClick={(event) => openWork(event, project)}>{project.title}</a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};
