import { classToProfileLevel } from './types';
import type { GameDefinition, ProfileLevel, ClassLevel, Subject } from './types';
import type { ChildProfile } from '@/stores/useProfileStore';

// --- Математика ---
import counting from './counting';
import addition from './addition';
import compare from './compare';
import mathExamples from './math-examples';
import timesTables from './times-tables';
import mathCompare from './math-compare';
import columnArithmetic from './column-arithmetic';
import fractionsCompare from './fractions-compare';
import clockTime from './clock-time';
import moneyBasics from './money-basics';
import recognizeDigit from './recognize-digit';
import measures from './measures';
import numberTiles from './number-tiles';
import wordProblems from './word-problems';
import perimeterArea from './perimeter-area';
import cubeNet from './cube-net';
import gears from './gears';
import commandMachine from './command-machine';
import geoLines from './geo-lines';
import numberParts from './number-parts';
import numberLine from './number-line';
import geoShapes from './geo-shapes';
import tensOnes from './tens-ones';
import pictograms from './pictograms';
import spaceTime from './space-time';
import writeDigits from './write-digits';
import makeProblem from './make-problem';
import multMeaning from './mult-meaning';
import windowOps from './window-ops';
import geo2 from './geo-2';
import alphaHyphen from './alpha-hyphen';
import words2 from './words-2';
import text2 from './text-2';
import reading2 from './reading-2';
// 3–4 клас (11.10.2026)
import numbers1000 from './numbers-1000';
import remainderEq from './remainder-eq';
import shopTime from './shop-time';
import circle3 from './circle-3';
import parts3 from './parts-3';
import sentence3 from './sentence-3';
import words3 from './words-3';
import reading3 from './reading-3';
import fractionStrip from './fraction-strip';
import dataCharts from './data-charts';
import wordParts from './word-parts';
import bigNumbers from './big-numbers';
import writtenOps from './written-ops';
import equations4 from './equations-4';
import motion4 from './motion-4';
import geometry4 from './geometry-4';
import cases4 from './cases-4';
import verbs4 from './verbs-4';
import text4 from './text-4';
import words4 from './words-4';
// --- Мова ---
import lettersFind from './letters-find';
import syllableBuild from './syllable-build';
import readingSpeed from './reading-speed';
import grammarParts from './grammar-parts';
import ukLetters from './uk-letters';
import ukSyllables from './uk-syllables';
import syllableWords from './syllable-words';
import ukReading from './uk-reading';
import ukSpelling from './uk-spelling';
import ukSounds from './uk-sounds';
import ukSentences from './uk-sentences';
import ukWords from './uk-words';
// --- Англійська ---
import lettersFindEn from './letters-find-en';
import englishWordPicture from './english-word-picture';
import englishWords from './english-words';
import enReading from './en-reading';
import enInstructions from './en-instructions';
import enTopics from './en-topics';
import enBuild from './en-build';
// --- Наука ---
import colorsFind from './colors-find';
import shapes from './shapes';
import waterStates from './water-states';
import sinkFloat from './sink-float';
import animalsHabitat from './animals-habitat';
import plantGrow from './plant-grow';
import seasonsWeather from './seasons-weather';
// --- Логіка ---
import logicSequences from './logic-sequences';
import sortingGame from './sorting-game';
import sudoku from './sudoku';
import magicSquare from './magic-square';
// --- Памʼять ---
import memoryPairs from './memory-pairs';
import whatsChanged from './whats-changed';
import digitSpan from './digit-span';
import reverseSequence from './reverse-sequence';
import memoryAssociations from './memory-associations';
// --- Світ ---
import worldFlags from './world-flags';
import continentsOceans from './continents-oceans';
import uaSymbols from './ua-symbols';
// --- Життя ---
import emotionsRecognize from './emotions-recognize';
import lifeScenarios from './life-scenarios';
import breathing from './breathing';
// --- Увага ---
import tapTheDot from './tap-the-dot';
import findShadow from './find-shadow';
import findSame from './find-same';
import oddOneOut from './odd-one-out';
import picPuzzle from './pic-puzzle';
import slidePuzzle from './slide-puzzle';
// --- Головоломки (переливання, зважування, логіка) ---
import pzJugs from './pz-jugs';
import pzSort from './pz-sort';
import pzScales from './pz-scales';
import pzShare from './pz-share';
import pourKids from './pour-kids';
import heavyKids from './heavy-kids';
import dressWeather from './dress-weather';
import animalSounds from './animal-sounds';
import dressFriend from './dress-friend';
import xylophoneRepeat from './xylophone-repeat';
import coloring from './coloring';
import pysanka from './pysanka';
import pzHanoi from './pz-hanoi';
import pzLights from './pz-lights';
import pzMaze from './pz-maze';
import pzHeavier from './pz-heavier';
import pzPath from './pz-path';
import pzRiver from './pz-river';
import mirror from './mirror';
import shopCoins from './shop-coins';
import traffic from './traffic';
import clockSet from './clock-set';

export const GAMES: GameDefinition[] = [
  // Математика
  counting, addition, compare, pzShare, pourKids, pzScales, pzPath, mathExamples, timesTables, mathCompare,
  geoLines, numberParts, numberLine, geoShapes, tensOnes, pictograms, spaceTime, writeDigits, makeProblem, multMeaning, windowOps, geo2, alphaHyphen, words2, text2, reading2, numbers1000, remainderEq, shopTime, circle3, parts3, sentence3, words3, reading3, fractionStrip, dataCharts, wordParts, bigNumbers, writtenOps, equations4, motion4, geometry4, cases4, verbs4, text4, words4, columnArithmetic, fractionsCompare, clockTime, moneyBasics, recognizeDigit, measures, numberTiles, wordProblems, perimeterArea, cubeNet, shopCoins, clockSet,
  // Мова
  ukLetters, ukSyllables, syllableWords, ukReading, ukSpelling, ukSounds, ukSentences, ukWords, lettersFind, syllableBuild, readingSpeed, grammarParts,
  // Англійська
  englishWords, enReading, enInstructions, lettersFindEn, englishWordPicture, enTopics, enBuild,
  // Наука
  colorsFind, shapes, dressWeather, animalSounds, dressFriend, xylophoneRepeat, coloring, pysanka, waterStates, sinkFloat, animalsHabitat, plantGrow, seasonsWeather, gears,
  // Логіка
  picPuzzle, slidePuzzle, pzJugs, pzSort, pzHanoi, pzLights, pzMaze, pzHeavier, heavyKids, pzRiver, traffic, mirror, logicSequences, sortingGame, sudoku, magicSquare, commandMachine,
  // Памʼять
  memoryPairs, whatsChanged, digitSpan, reverseSequence, memoryAssociations,
  // Світ
  worldFlags, continentsOceans, uaSymbols,
  // Життя
  emotionsRecognize, lifeScenarios, breathing,
  // Увага
  findShadow, findSame, oddOneOut, tapTheDot,
];

/**
 * Ілюстрації карток ігор дошкілля: public/games/<id>.webp, стиль «дитяча книжка» як у місць
 * (kuznya-image-gen/gen_shkolyaryk_games.py, 09.10.2026). Замість emoji — щоб було зрозуміло без читання.
 */
const GAME_IMAGES = new Set<string>([
  'uk-letters',
  'letters-find',
  'uk-syllables',
  'syllable-words',
  'letters-find-en',
  'odd-one-out',
  'english-word-picture',
  'syllable-build',
  'english-words',
  'counting',
  'recognize-digit',
  'compare',
  'pz-share',
  'pour-kids',
  'addition',
  'pic-puzzle',
  'colors-find',
  'shapes',
  'sorting-game',
  'pz-sort',
  'logic-sequences',
  'memory-associations',
  'pz-maze',
  'pz-heavier',
  'command-machine',
  'find-same',
  'find-shadow',
  'memory-pairs',
  'whats-changed',
  'tap-the-dot',
  'animals-habitat',
  'plant-grow',
  'seasons-weather',
  'water-states',
  'sink-float',
  'gears',
  'ua-symbols',
  'emotions-recognize',
  'breathing',
  'life-scenarios',
]);
for (const g of GAMES) if (!g.image && GAME_IMAGES.has(g.id)) g.image = `/games/${g.id}.webp`;

const byId = new Map<string, GameDefinition>(GAMES.map((g) => [g.id, g]));

export function getGame(id: string): GameDefinition | undefined {
  return byId.get(id);
}

/**
 * Навчальний клас профілю (G1): явний `class_level`, якщо заданий (онбординг G5 /
 * діагностика G4), інакше — тимчасовий вивід із віку. Віку вистачає лише до 2 класу;
 * 3–4 клас вимагають явного class_level (тому онбординг вибору класу — обовʼязковий крок G5).
 */
export function profileClass(profile: Pick<ChildProfile, 'age_group' | 'class_level'>): ClassLevel {
  if (profile.class_level) return profile.class_level;
  switch (profile.age_group) {
    case 'under_4':
    case '5-6':
      return 'preschool';
    case '6-7':
      return 'grade1';
    case '7-8':
      return 'grade2';
    default:
      return 'preschool';
  }
}

/** «Трек» гри (дошкільний/шкільний) — похідний від класу. Зворотна сумісність зі старими генераторами. */
export function profileLevel(profile: Pick<ChildProfile, 'age_group' | 'class_level'>): ProfileLevel {
  return classToProfileLevel(profileClass(profile));
}

/** Ігри, доступні для «треку» гри (ProfileLevel). Лишається для зворотної сумісності. */
export function gamesForLevel(level: ProfileLevel): GameDefinition[] {
  return GAMES.filter((g) => g.levels.includes(level));
}

/**
 * Явне звуження доступності гри за КЛАСОМ (G3). Ключ — game.id. Якщо гра тут є —
 * показуємо лише переліченим класам; інакше — fallback на levels-трек
 * (classToProfileLevel): дошкільні L0-ігри → preschool, шкільні L3-ігри → 1–4 клас.
 * Значення — за availableFor старої версії + логіка появи тем НУШ (множення/дроби —
 * з 2 класу; периметр/площа — з 2; географія/магічний квадрат — 3–4).
 */
const AVAILABLE_BY_CLASS: Record<string, ClassLevel[]> = {
  // старші математичні теми — не раніше відповідного класу НУШ
  'times-tables': ['grade2', 'grade3', 'grade4'],
  // 11.10: у програмі 1–2 класу дробів немає — з 3 класу
  'fractions-compare': ['grade3', 'grade4'],
  // стовпчик — не в програмі 1 класу (Савченко, звірка 10.10): лише з 2 класу
  'column-arithmetic': ['grade2', 'grade3', 'grade4'],
  'perimeter-area': ['grade2', 'grade3', 'grade4'],
  'magic-square': ['grade3', 'grade4'],
  // розгортки куба — просторова тема 3–4 класу
  'cube-net': ['grade3', 'grade4'],
  // пари «однакові / сума 10» — рахунок першого десятка; для 3–4 класу запросто (аудит 07.10)
  'number-tiles': ['grade1', 'grade2'],
  // лінії й відрізки — геометрія 1 класу (11.10)
  'geo-lines': ['grade1', 'grade2'],
  'number-parts': ['grade1'],
  'number-line': ['grade1'],
  'geo-shapes': ['grade1'],
  // числа до 100 — 2 півріччя 1 класу; у план дня поки не додано (жовтень)
  'tens-ones': ['grade1', 'grade2'],
  // буквар і склади — дошкілля та 1 клас; у 2–4 класі це вже пройдене
  'uk-letters': ['preschool', 'grade1'],
  'uk-syllables': ['preschool', 'grade1'],
  'pictograms': ['grade1', 'grade2'],
  'space-time': ['grade1'],
  'write-digits': ['grade1'],
  'make-problem': ['grade1'],
  'mult-meaning': ['grade2'],
  'window-ops': ['grade2'],
  'geo-2': ['grade2'],
  'alpha-hyphen': ['grade2'],
  'words-2': ['grade2'],
  'text-2': ['grade2'],
  'reading-2': ['grade2'],
  // 3–4 клас за програмою Савченко 3–4 (11.10.2026)
  'numbers-1000': ['grade3'],
  'remainder-eq': ['grade3'],
  'shop-time': ['grade3'],
  'circle-3': ['grade3'],
  'parts-3': ['grade3'],
  'sentence-3': ['grade3'],
  'words-3': ['grade3'],
  'reading-3': ['grade3'],
  'fraction-strip': ['grade3', 'grade4'],
  'data-charts': ['grade3', 'grade4'],
  'word-parts': ['grade3', 'grade4'],
  'big-numbers': ['grade4'],
  'written-ops': ['grade4'],
  'equations-4': ['grade4'],
  'motion-4': ['grade4'],
  'geometry-4': ['grade4'],
  'cases-4': ['grade4'],
  'verbs-4': ['grade4'],
  'text-4': ['grade4'],
  'words-4': ['grade4'],
  // «Склади слово» — і 1 класу (читання слів)
  'syllable-build': ['preschool', 'grade1'],
  // «Додавання» на предметах — і 1 класу (у межах 10)
  'addition': ['preschool', 'grade1'],
  'uk-sounds': ['grade1'],
  'uk-sentences': ['grade1'],
  'uk-words': ['grade1'],
  // мова/світ для старших
  'reading-speed': ['grade2', 'grade3', 'grade4'],
  // 11.10: 1 клас — варіант з питаннями хто? що? / який? / що робить? (без термінів)
  'grammar-parts': ['grade1', 'grade2', 'grade3', 'grade4'],
  'uk-spelling': ['grade2', 'grade3', 'grade4'],
  'continents-oceans': ['grade3', 'grade4'],
  'world-flags': ['grade2', 'grade3', 'grade4'],
  // переважно для найменших
  'seasons-weather': ['preschool', 'grade1', 'grade2'],
};

/** Навички, які тренує гра на цій складності для цього класу (skillsFor, інакше skillIds). */
export function gameSkills(g: GameDefinition, difficulty: number, classLevel?: ClassLevel | null): string[] {
  const d = difficulty as 1 | 2 | 3;
  if (g.skillsFor && classLevel) return g.skillsFor(d, classLevel);
  return g.skillIds?.[d] ?? [];
}

/** Ігри, доступні для навчального КЛАСУ дитини (G3). Явне звуження + fallback на трек. */
export function gamesForClass(classLevel: ClassLevel): GameDefinition[] {
  const track = classToProfileLevel(classLevel);
  return GAMES.filter((g) => {
    const allow = AVAILABLE_BY_CLASS[g.id];
    return allow ? allow.includes(classLevel) : g.levels.includes(track);
  });
}

export const SUBJECT_META: Record<Subject, { title: string; emoji: string }> = {
  math: { title: 'Математика', emoji: '🔢' },
  language: { title: 'Мова', emoji: '📖' },
  english: { title: 'Англійська', emoji: '📗' },
  science: { title: 'Наука', emoji: '🔬' },
  logic: { title: 'Логіка', emoji: '🧠' },
  puzzles: { title: 'Головоломки', emoji: '🧩' },
  memory: { title: "Памʼять", emoji: '🧠' },
  world: { title: 'Світ', emoji: '🌍' },
  life: { title: 'Життя', emoji: '💛' },
  attention: { title: 'Увага', emoji: '🎯' },
};

export const SUBJECT_ORDER: Subject[] = [
  'math', 'language', 'english', 'puzzles', 'science', 'logic', 'memory', 'world', 'life', 'attention',
];

/**
 * Ігри, які на головному екрані не показуємо: їх замінили повніші
 * (english-word-picture — 12 слів → «Мої слова» на 89 слів з повтором).
 * У реєстрі лишаються — для старих посилань і історії прогресу.
 */
export const HUB_HIDDEN = new Set(['english-word-picture']);
