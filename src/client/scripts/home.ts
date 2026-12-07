// User output feedback at the end of the round
import { wordGuessedOutput, wordNotGuessedOutput, timeIsOutOutput } from '../data/output.js';

interface ProgressLevel {
    level: string;
    guessed_count: number | string;
    total_count: number | string;
}

interface WordResponse {
    id: number;
    word: string;
    description: string;
    example1: string;
    example2: string;
}

interface GuessResponse {
    correct: boolean;
    persisted?: boolean;
    progress?: ProgressLevel[];
}

// CONFIGURATION & STATE
const MAX_ATTEMPTS = 3;
let chosenTime: number | 'Any' = 'Any';
let currentLevel = 'B1';

let gameStarted = false;
let isUserGuessed = false;
let hasProcessedGuess = false;
let attemptsRemaining = MAX_ATTEMPTS;
let isOutOfTime = false;

// DATA VARIABLES
let currentWord = '';
let currentDescription = '';
let currentFirstExample = '';
let currentSecondExample = '';
let currentWordID: number | undefined;
let progressData: ProgressLevel[] | undefined;
let timerInterval: ReturnType<typeof setInterval> | undefined;
let isGuessSubmitting = false;
let isGuessCommitting = false;
let hasCommittedGuess = false;
let lastSubmittedGuess = '';

// DOM ELEMENTS
const gameArea = getElement('game-area');
const resultArea = getElement('result-area');
const settingsArea = getElement('settings-area');
const navigationArea = getElement('navigation-area');
const welcomeScreen = getElement('welcome-screen');
const timeContainer = getElement('time-container');
const timeCounter = getElement('time-counter');
const wordDescription = getElement('word-description');
const levelDisplay = getElement('level-display');
const keyHints = getElement('key-hints');
const startGameText = getElement('start-game');
const restartGameText = getElement('restart-game');
const inputContainer = getElement('word-input-container');
const submitGuessButton = getElement('submit-guess');
const authorizeButton = getElement('btn-authorize');

// Word data elements
const resultWord = getElement('result-word');
const resultDescription = getElement('result-description');

// Result elements
const firstExample = getElement('example-1');
const secondExample = getElement('example-2');
const resultMessage = getElement('result-message');

// Changeable result output
let outputTitle = '';

function getElement(id: string): HTMLElement {
    const element = document.getElementById(id);
    if (!element) {
        throw new Error(`Missing required page element: ${id}`);
    }
    return element;
}

// Initialization
initGame();

// GLOBAL EVENT LISTENERS
// Shortcuts: Space (Start), Tab (Return To Menu), Enter (Submit Guess)
document.addEventListener('keydown', function (event) {
    if (event.code === 'Space' && !gameStarted && settingsArea.style.display !== 'none') {
        startGame();
    }
    if (event.key === 'Tab') {
        event.preventDefault();
        returnToMainMenu();
    }
    if (event.key === 'Enter' && gameStarted && checkWordLength()) {
        checkGuess();
    }
});

// Main initialization function: loads progress and binds UI events
async function initGame() {
    window.onload = async () => {
        await loadProgress();
        bindUIControls();
    };
}

// Bind click events to UI buttons and text elements
function bindUIControls() {
    authorizeButton.addEventListener('click', function () {
        window.location.href = '/login';
    });

    submitGuessButton.addEventListener('click', () => {
        if (gameStarted && checkWordLength()) checkGuess();
    });

    startGameText.addEventListener('click', startGame);

    restartGameText.addEventListener('click', returnToMainMenu);

    document.querySelectorAll<HTMLElement>('.settings-level').forEach((element) => {
        element.addEventListener('click', () => selectLevel(element));
    });
    document.querySelectorAll<HTMLElement>('.settings-time').forEach((element) => {
        element.addEventListener('click', () => selectTime(element));
    });
}

// GAME LOGIC
// Prepares the UI and data for a new round
async function startGame() {
    // UI updates
    settingsArea.classList.add('hidden');
    settingsArea.style.display = 'none';

    wordDescription.classList.remove('hidden');

    restartGameText.style.display = 'inline';
    restartGameText.innerHTML = 'Restart';

    startGameText.style.display = 'none';
    keyHints.classList.add('hidden');
    levelDisplay.classList.remove('hidden');

    submitGuessButton.style.display = 'inline';
    submitGuessButton.classList.remove('hidden');

    attemptsRemaining = MAX_ATTEMPTS;
    gameStarted = true;
    isOutOfTime = false;
    hasProcessedGuess = false;
    isGuessSubmitting = false;
    isGuessCommitting = false;
    hasCommittedGuess = false;
    lastSubmittedGuess = '';

    // Time Setup
    const selectedTime = document.querySelector('.settings-time.selected');
    if (!selectedTime?.textContent) {
        throw new Error('No time option is selected');
    }
    const timeValue = selectedTime.textContent.trim();
    chosenTime = timeValue === 'Any' ? 'Any' : parseInt(timeValue, 10);
    if (typeof chosenTime === 'number' && Number.isNaN(chosenTime)) {
        throw new Error('Selected time is invalid');
    }

    if (chosenTime !== 'Any') {
        setTimer();
    }

    // Word Fetching
    await pickRandomWord(currentLevel);
    wordDescription.innerHTML = currentDescription;

    // Input Creation
    createInputBlocks(currentWord.length);
    // console.log("Game started!");
}

// Sets up the visual timer and starts the interval
function setTimer() {
    if (chosenTime === 'Any') return;
    timeCounter.textContent = String(chosenTime);
    timeContainer.classList.remove('hidden');
    updateTimer();
    timerInterval = setInterval(updateTimer, 1000);
}

// Decrements timer. Triggered every second
function updateTimer() {
    timeCounter.textContent = String(chosenTime);
    if (typeof chosenTime === 'number' && chosenTime > 0) {
        chosenTime--;
    } else {
        if (timerInterval !== undefined) clearInterval(timerInterval);
        isUserGuessed = false;
        isOutOfTime = true;
        finalizeTimedOutRound();
    }
}

// Generates input fields for each letter of the target word.
// Adds navigationArea logic (Arrow keys, Backspace) for these specific inputs
function createInputBlocks(length: number): void {
    // Create inputs
    for (let i = 0; i < length; i++) {
        let input = document.createElement('input');
        input.type = 'text';
        input.maxLength = 1;
        input.classList.add('letter-box');

        if (i === 0) input.classList.add('first-box');
        else if (i === length - 1) input.classList.add('last-box');
        else input.classList.add('middle-box');

        inputContainer.appendChild(input);
    }

    // Add navigationArea logic to new inputs
    const inputs = document.querySelectorAll<HTMLInputElement>('.letter-box:not([disabled])');
    if (inputs.length > 0) inputs[0].focus();

    inputs.forEach((input, index) => {
        // Allow only letters
        input.addEventListener('keypress', (event) => {
            if (!/[a-zA-Z]/.test(event.key)) {
                event.preventDefault();
            }
        });

        // Auto-focus next input
        input.addEventListener('input', () => {
            if (input.value && index < length - 1) {
                inputs[index + 1].focus();
            }
        });

        // Navigation (Backspace, Arrows)
        input.addEventListener('keydown', (event) => {
            if (event.key === 'Backspace' && !input.value && index > 0) {
                inputs[index - 1].focus();
            }
            if (event.key === 'ArrowRight' && index < inputs.length - 1) {
                inputs[index + 1].focus();
                event.preventDefault();
            }
            if (event.key === 'ArrowLeft' && index > 0) {
                inputs[index - 1].focus();
                event.preventDefault();
            }
        });
    });
}

// Validates if the user has filled all input fields
function checkWordLength() {
    const inputs = document.querySelectorAll<HTMLInputElement>('.letter-box:not([disabled])');
    let userGuess = Array.from(inputs)
        .map((input) => input.value)
        .join('');
    return userGuess.length === currentWord.length;
}

function getCurrentGuess(): { inputs: NodeListOf<HTMLInputElement>; userGuess: string } {
    const inputs = document.querySelectorAll<HTMLInputElement>('.letter-box:not([disabled])');
    const userGuess = Array.from(inputs)
        .map((input) => input.value)
        .join('');

    return { inputs, userGuess };
}

// Processes the user's guess through the server response, updates input colors, and checks win/loss condition
async function checkGuess() {
    if (hasProcessedGuess || isGuessSubmitting) return;
    if (currentWordID === undefined) return;

    isGuessSubmitting = true;

    try {
        const { inputs, userGuess } = getCurrentGuess();
        lastSubmittedGuess = userGuess;
        const guessResult = await submitGuess(currentWordID, userGuess);

        if (!guessResult) return;

        applyGuessResult(guessResult, inputs, userGuess);
    } finally {
        isGuessSubmitting = false;
    }
}

async function finalizeTimedOutRound() {
    if (hasProcessedGuess || isGuessSubmitting) return;
    if (currentWordID === undefined) return;

    isGuessSubmitting = true;

    try {
        const { inputs, userGuess } = getCurrentGuess();
        lastSubmittedGuess = userGuess;
        const guessResult = await submitGuess(currentWordID, userGuess);

        if (!guessResult) {
            hasProcessedGuess = true;
            showGameResults();
            return;
        }

        isUserGuessed = guessResult.correct;
        hasCommittedGuess = guessResult.persisted === true;

        if (guessResult.progress) {
            progressData = guessResult.progress;
            setLevelStats();
        }

        colorInputs(inputs, userGuess);
        hasProcessedGuess = true;
        setTimeout(() => showGameResults(), 500);
    } finally {
        isGuessSubmitting = false;
    }
}

function applyGuessResult(
    guessResult: GuessResponse,
    inputs: NodeListOf<HTMLInputElement>,
    userGuess: string
): void {
    isUserGuessed = guessResult.correct;
    hasCommittedGuess = guessResult.persisted === true;

    if (guessResult.progress) {
        progressData = guessResult.progress;
        setLevelStats();
    }

    // Check if game should end (Win, No Attempts Left, or Time Out)
    if (isOutOfTime || attemptsRemaining <= 1 || isUserGuessed) {
        hasProcessedGuess = true;

        // Color the last attempts before showing results
        colorInputs(inputs, userGuess);
        setTimeout(() => showGameResults(), 500);
        return;
    }

    // If game continues
    attemptsRemaining--;
    colorInputs(inputs, userGuess);

    // Add spacer and new row
    const space = document.createElement('div');
    space.classList.add('margin-div');
    inputContainer.appendChild(space);

    createInputBlocks(currentWord.length);
}

// Helper to color inputs based on correctness
function colorInputs(inputs: NodeListOf<HTMLInputElement>, userGuess: string): void {
    inputs.forEach((input, index) => {
        input.disabled = true;
        const guessedChar = userGuess[index].toLowerCase();
        const correctChar = currentWord[index].toLowerCase();
        if (guessedChar === correctChar) input.classList.add('guessedLetter');
        else if (currentWord.includes(guessedChar)) input.classList.add('containsLetter');
        else input.classList.add('notGuessedLetter');
    });
}

// Transitions from Active Game Area to Result Area
function showGameResults() {
    timeContainer.classList.add('hidden');
    gameArea.style.display = 'none';
    resultMessage.className = '';
    if (timerInterval !== undefined) clearInterval(timerInterval);

    if (isUserGuessed) {
        outputTitle = wordGuessedOutput[Math.floor(Math.random() * wordGuessedOutput.length)];
        resultMessage.classList.add('guessedWord');
    } else {
        if (chosenTime !== 'Any' && isOutOfTime) {
            outputTitle = timeIsOutOutput[Math.floor(Math.random() * timeIsOutOutput.length)];
        } else {
            outputTitle =
                wordNotGuessedOutput[Math.floor(Math.random() * wordGuessedOutput.length)];
        }
        resultMessage.classList.add('notGuessedWord');
    }

    // Output word data to DOM elements
    resultWord.textContent = capitalizeWord(currentWord);
    resultDescription.textContent = currentDescription;
    firstExample.textContent = currentFirstExample;
    secondExample.textContent = currentSecondExample;
    resultMessage.textContent = outputTitle;

    resultArea.style.display = 'block';
    restartGameText.innerHTML = 'Guess next word';

    commitFinalGuess();
}

// Resets the game state and returns to the main settings menu
function returnToMainMenu() {
    // UI Resets
    inputContainer.innerHTML = '';

    timeContainer.classList.add('hidden');
    levelDisplay.classList.add('hidden');

    submitGuessButton.classList.add('hidden');
    submitGuessButton.style.display = 'none';

    keyHints.classList.remove('hidden');
    wordDescription.innerHTML = 'the description of word will be displayed here';

    startGameText.style.display = 'inline';
    restartGameText.style.display = 'none';

    settingsArea.style.display = 'flex';
    settingsArea.classList.remove('hidden');

    updateLevelStat(currentLevel);

    gameArea.style.display = 'block';
    resultArea.style.display = 'none';

    gameStarted = false;
    if (timerInterval !== undefined) clearInterval(timerInterval);
    isGuessSubmitting = false;
    isGuessCommitting = false;
    hasCommittedGuess = false;
    lastSubmittedGuess = '';

    // console.log("Home layout is back.");
}

// UTILITIES

function capitalizeWord(word: string): string {
    return word[0].toUpperCase() + word.slice(1);
}

function selectLevel(element: HTMLElement): void {
    document.querySelectorAll('.settings-level').forEach((el) => {
        el.classList.remove('selected');
    });
    element.classList.add('selected');
    currentLevel = element.textContent.trim().substring(0, 2);
    levelDisplay.textContent = currentLevel;
}

function selectTime(element: HTMLElement): void {
    document.querySelectorAll('.settings-time').forEach((el) => {
        el.classList.remove('selected');
    });
    element.classList.add('selected');
    timeCounter.textContent = element.textContent.trim();
}

async function updateLevelStat(level: string): Promise<void> {
    if (!progressData) return;
    const levelData = progressData.find((obj) => obj.level === level);
    if (!levelData) return;
    let guessed = Number(levelData.guessed_count);
    const total = Number(levelData.total_count);
    const countElement = document.getElementById(`level-stat-${level.toLowerCase()}`);
    if (countElement && guessed < total) {
        countElement.textContent = `${guessed++}/${total}`;
    }
}

function setLevelStats(): void {
    if (!progressData) return;
    progressData.forEach((levelObj) => {
        const level = levelObj.level;
        const guessed = levelObj.guessed_count;
        const total = levelObj.total_count;
        if (Number.isNaN(Number(total))) return;
        const countElement = document.getElementById(`level-stat-${level.toLowerCase()}`);
        if (countElement) {
            countElement.textContent = `${guessed}/${total}`;
        }
    });
}

// API INTERACTION

async function pickRandomWord(level: string): Promise<void> {
    try {
        const res = await fetch(`/api/words/random?level=${encodeURIComponent(level)}`, {
            credentials: 'include',
        });

        if (res.status === 401) {
            updateUIStateBasedOnAuth(false);
            return;
        }

        if (!res.ok) throw new Error('Failed to fetch word!');

        const randomWord = (await res.json()) as WordResponse;

        currentWordID = randomWord.id;
        currentWord = randomWord.word;
        currentDescription = randomWord.description;
        currentFirstExample = randomWord.example1;
        currentSecondExample = randomWord.example2;
    } catch (err) {
        console.error('Word fetch error:', err);
    }
}

async function submitGuess(
    wordId: number,
    userGuess: string,
    commitGuess = false
): Promise<GuessResponse | null> {
    try {
        const res = await fetch(`/api/words/${wordId}/guess`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ guess: userGuess, commit: commitGuess }),
        });

        if (res.status === 401) {
            updateUIStateBasedOnAuth(false);
            return null;
        }

        if (!res.ok) {
            console.error('Failed to submit guess');
            return null;
        }

        const data = (await res.json()) as GuessResponse;

        progressData = data.progress;
        setLevelStats();

        return data;
    } catch (error) {
        console.log('Error submitting guess:', error);
        return null;
    }
}

async function commitFinalGuess() {
    if (hasCommittedGuess || isGuessCommitting || !lastSubmittedGuess) return;
    if (currentWordID === undefined) return;

    hasCommittedGuess = true;
    isGuessCommitting = true;

    try {
        const data = await submitGuess(currentWordID, lastSubmittedGuess, true);

        if (!data) return;

        if (data.progress) {
            progressData = data.progress;
            setLevelStats();
        }
    } catch (error) {
        console.log('Error committing final guess:', error);
    } finally {
        isGuessCommitting = false;
    }
}

async function loadProgress() {
    try {
        const res = await fetch('/api/progress', { credentials: 'include' });

        if (res.status === 401) {
            updateUIStateBasedOnAuth(false);
            return;
        }

        if (!res.ok) {
            console.error('Failed to fetch progress');
            return;
        }

        progressData = (await res.json()) as ProgressLevel[];
        updateUIStateBasedOnAuth(true);
        setLevelStats();
    } catch (err) {
        console.error('Progress load error:', err);
        updateUIStateBasedOnAuth(false);
    }
}

async function updateUIStateBasedOnAuth(isAuthenticated: boolean): Promise<void> {
    if (!isAuthenticated) {
        gameArea.style.display = 'none';
        navigationArea.style.display = 'none';
        welcomeScreen.style.display = 'block';
        setTimeout(() => {
            requestAnimationFrame(() => welcomeScreen.classList.add('visible'));
        }, 300);
    } else {
        welcomeScreen.style.display = 'none';
        gameArea.style.display = 'block';
        navigationArea.style.display = 'block';
        setTimeout(() => {
            requestAnimationFrame(() => {
                navigationArea.classList.add('visible');
                gameArea.classList.add('visible');
            });
        }, 300);
    }
}
