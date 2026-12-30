/**
 * Líneas que se dibujan sobre la foto de cada servicio, calcadas de la propia obra. Las coordenadas
 * van sobre la foto llevada a 1600 px de ancho.
 */
export interface Tracing {
  image: string;
  work: string;
  /** Alto de la foto con 1600 px de ancho. */
  height: number;
  /** Qué parte se ve cuando la foto sobra por los lados o por abajo (0–1). */
  focus: readonly [number, number];
  stroke: number;
  lines: readonly string[];
  /** Superficies que se tiñen al terminar el dibujo. */
  areas?: readonly string[];
}

/** Huellas de la escalera: borde de cada peldaño, de abajo arriba. */
const STEPS = [
  [622, 1552, 920, 1725], [650, 1488, 952, 1648], [680, 1422, 972, 1575], [708, 1355, 990, 1495],
  [740, 1292, 1012, 1422], [768, 1235, 1035, 1350], [795, 1165, 1052, 1272], [825, 1100, 1070, 1200],
  [850, 1045, 1090, 1125], [875, 975, 1118, 1030], [895, 905, 1140, 935], [900, 850, 1150, 835],
  [905, 780, 1138, 740], [900, 715, 1112, 655], [900, 655, 1058, 575], [900, 600, 1000, 510],
].map(([x1, y1, x2, y2]) => `M${x1} ${y1}L${x2} ${y2}`);

export const TRACINGS: Record<string, Tracing> = {
  promocion: {
    image: '/obras/residencias-caroni/rc-03-alzado-avila.webp',
    work: 'Residencias Caroní',
    height: 1600,
    focus: [0.5, 0],
    stroke: 5,
    lines: [
      'M124 1330V535L190 518L1352 56L1358 596L1140 641',
      'M577 1415V380L728 325V1415',
      'M860 665V350M892 665V350M1208 740V460M1238 750V460',
      'M728 742L860 710Q900 703 950 716L1305 790L1312 905',
      'M728 792L840 766Q890 758 940 768L1305 850',
      'M728 925L850 903Q900 898 960 903L1310 955V1032',
      'M728 972L850 955Q890 950 940 957L1305 1000',
      'M728 1095L860 1090H960L1312 1112V1166L900 1143H728',
    ],
    areas: ['M735 322L1352 66L1358 596L1138 641L1085 600Z'],
  },
  gerencia: {
    image: '/obras/casa-am/casa-am-04.webp',
    work: 'Casa AM',
    height: 900,
    focus: [0.12, 0],
    stroke: 3.2,
    lines: [
      'M103 333L285 420L500 330L720 230Q760 218 800 216L1000 200L1180 182',
      'M103 333L160 300M103 346L285 433L500 343L720 243Q760 230 800 228L1000 212',
      'M165 375L200 498M295 430L322 572M510 338L525 475M545 325L562 465',
      'M745 240L742 358M768 232V355M1010 215V318M1165 185L1155 300',
      'M0 440L60 425L320 600L640 470L720 385L850 350L1130 320L1240 295',
      'M105 720L640 555L1290 310',
      'M470 780L790 655L1440 360',
      'M640 555L735 655M880 465L990 540M1100 385L1215 440',
    ],
    areas: ['M640 555L880 465L990 540L735 655Z'],
  },
  construccion: {
    image: '/obras/tienda-restaurante/tr-04-obra-escalera-acero.webp',
    work: 'Tienda + Restaurante',
    height: 2133,
    focus: [0.5, 0.08],
    stroke: 5.5,
    lines: [
      'M915 1860L985 1560L1085 1200C1120 1080 1150 980 1160 890C1165 800 1150 680 1080 580C1000 470 860 385 740 335C640 280 560 230 415 190',
      'M610 1560L570 1480L740 1120C790 1010 850 900 885 745C800 620 660 510 500 480',
      ...STEPS,
    ],
  },
  remodelaciones: {
    image: '/obras/fendi/fendi-02-geometria-azotea.webp',
    work: 'FENDI',
    height: 900,
    focus: [0.6, 0],
    stroke: 3.2,
    lines: [
      'M578 250L548 208L640 178L625 150L880 58L948 84L1058 114L1074 108L1172 146L1145 215',
      'M578 250L778 238L822 272L878 234L1145 215',
      'M578 250L615 635M1148 215L1068 590M822 272L812 640',
      'M712 300L820 350L890 312',
      'M612 408L778 400L818 420L890 385L1108 372',
      'M612 468L778 458L818 478L862 450L1095 432',
      'M720 500L815 548L855 522L1088 500',
      'M615 635L778 618L812 640L856 605L1065 590',
    ],
  },
  urbanismo: {
    image: '/obras/casa-blanca-galipan/cbg-02-muros-geotecnicos.webp',
    work: 'Casa Blanca Galipán',
    height: 900,
    focus: [0.58, 0],
    stroke: 3.2,
    lines: [
      'M1360 440L1030 200L1020 250L1325 495',
      'M765 345V302L800 295L1030 500M765 302L1000 540M765 345L985 560',
      'M490 312L510 320L490 370L320 535L380 560',
      'M320 535V585L700 722L790 705M380 560L700 705',
      'M470 222C540 205 600 250 615 300L600 380',
      'M600 198L655 262L625 330',
    ],
    areas: ['M800 295L1020 255L1290 470L1050 530L1030 500Z', 'M500 380L640 385L700 440L900 610L790 700L700 705L385 555Z'],
  },
  'construccion-especializada': {
    image: '/obras/urgencias-911-torre-europa/ue-03-sala-tratamiento.webp',
    work: 'Urgencias 9·11 Torre Europa',
    height: 1200,
    focus: [1, 0],
    stroke: 4,
    lines: [
      'M508 778V412L570 424L822 466L932 442L970 450L1530 330',
      'M570 424V760M822 466V728M932 442V740',
      'M508 778L575 760L820 725L930 742',
      'M570 603H970L1530 600M570 618H822',
      'M508 778C700 920 860 1060 1030 1200',
      'M1130 98L1250 40L1268 103L1162 150ZM385 120L498 165L425 307L357 293Z',
      'M995 315L1042 297L1073 312L1025 332ZM1302 292L1385 266L1394 284L1312 308Z',
      'M645 447L671 450V519L645 517ZM781 469L799 471V530L781 528ZM1045 440L1074 438V514L1045 516ZM1236 404L1280 398V490L1236 496Z',
    ],
  },
};
