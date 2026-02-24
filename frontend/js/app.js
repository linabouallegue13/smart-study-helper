async function testBackendConnection() {
    try {
        const response = await fetch('http://localhost:8000/');
        console.log('✅ Backend is reachable');
        return true;
    } catch (error) {
        console.error('❌ Backend is not reachable:', error);
        return false;
    }
}

// Call this when the page loads
document.addEventListener('DOMContentLoaded', testBackendConnection);

// Tab functionality
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        
        tab.classList.add('active');
        const tabId = tab.getAttribute('data-tab');
        document.getElementById(tabId).classList.add('active');
    });
});

// Upload functionality
const uploadArea = document.getElementById('uploadArea');
const browseButton = document.getElementById('browseButton');
const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = '.pdf,.txt';
fileInput.style.display = 'none';

document.body.appendChild(fileInput);

// Click events
uploadArea.addEventListener('click', () => fileInput.click());
browseButton.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
});

fileInput.addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (file) {
        await uploadFile(file);
    }
});

// Drag and drop functionality
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '#4361ee';
    uploadArea.style.backgroundColor = 'rgba(67, 97, 238, 0.05)';
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.style.borderColor = '#4895ef';
    uploadArea.style.backgroundColor = '';
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '#4895ef';
    uploadArea.style.backgroundColor = '';
    
    const file = e.dataTransfer.files[0];
    if (file) {
        uploadFile(file);
    }
});

// File upload function
async function uploadFile(file) {
    const uploadText = uploadArea.querySelector('.upload-text h3');
    const originalText = uploadText.textContent;
    uploadText.textContent = 'Processing file...';
    uploadArea.classList.add('loading');

    const formData = new FormData();
    formData.append('file', file);

    try {
        console.log('📤 Uploading file:', file.name);
        const response = await fetch('http://localhost:8000/upload/', {
            method: 'POST',
            body: formData,
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        console.log('✅ Upload successful:', result);
        
        updateSummarySection(result);
        await generateQuizFromFile(file);
        await generateFlashcardsFromFile(file);
        
        document.getElementById('results').style.display = 'block';
        document.getElementById('results').scrollIntoView({ behavior: 'smooth' });

    } catch (error) {
        console.error('❌ Upload failed:', error);
        alert('Upload failed: ' + error.message);
    } finally {
        uploadText.textContent = originalText;
        uploadArea.classList.remove('loading');
        fileInput.value = '';
    }
}

// Generate quiz from uploaded file
async function generateQuizFromFile(file) {
    try {
        const formData = new FormData();
        formData.append('file', file);
        
        console.log('🔄 Generating quiz...');
        const response = await fetch('http://localhost:8000/study/generate-quiz?num_questions=5', {
            method: 'POST',
            body: formData,
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const quizResult = await response.json();
        console.log('✅ Quiz generated:', quizResult);
        updateQuizSection(quizResult);
        
    } catch (error) {
        console.error('❌ Quiz generation failed:', error);
        showFallbackQuiz();
    }
}

// Generate flashcards from uploaded file - USING REAL CONTENT EXTRACTION
async function generateFlashcardsFromFile(file) {
    console.log('🔄 Generating flashcards from file content:', file.name);
    
    const flashcardsContent = document.getElementById('flashcardsContent');
    
    // Show extraction progress
    flashcardsContent.innerHTML = `
        <style>
            .extraction-state {
                text-align: center;
                padding: 3rem;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                border-radius: 12px;
                margin: 1rem 0;
            }
            .extraction-spinner {
                border: 4px solid rgba(255,255,255,0.3);
                border-top: 4px solid white;
                border-radius: 50%;
                width: 50px;
                height: 50px;
                animation: spin 1s linear infinite;
                margin: 0 auto 1rem;
            }
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
            .extraction-steps {
                text-align: left;
                display: inline-block;
                margin: 1rem auto;
            }
            .extraction-step {
                margin: 0.5rem 0;
                opacity: 0.7;
            }
            .extraction-step.active {
                opacity: 1;
                font-weight: bold;
            }
        </style>
        <div class="extraction-state">
            <div class="extraction-spinner"></div>
            <h3>Extracting Knowledge from Your File</h3>
            <p>Analyzing "${file.name}" to create personalized flashcards...</p>
            <div class="extraction-steps">
                <div class="extraction-step active">📖 Reading file content...</div>
                <div class="extraction-step">🔍 Identifying key concepts...</div>
                <div class="extraction-step">🎴 Generating flashcards...</div>
            </div>
            <small>Creating flashcards specifically from YOUR content</small>
        </div>
    `;
    
    try {
        const formData = new FormData();
        formData.append('file', file);
        
        console.log('📤 Sending file to backend for content extraction...');
        
        // Use the correct endpoint that matches your backend
        const response = await fetch('http://localhost:8000/study/generate-flashcards?num_cards=10', {
            method: 'POST',
            body: formData,
        });

        console.log('📥 Backend response status:', response.status);
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Backend error:', errorText);
            throw new Error(`Backend error: ${response.status} - ${errorText}`);
        }

        const flashcardsResult = await response.json();
        console.log('✅ Flashcards extracted from content:', flashcardsResult);
        
        if (flashcardsResult.flashcards && flashcardsResult.flashcards.length > 0) {
            console.log(`🎉 Successfully extracted ${flashcardsResult.flashcards.length} flashcards from your file`);
            updateFlashcardsSection(flashcardsResult);
        } else {
            throw new Error('No flashcards could be generated from the file content');
        }
        
    } catch (error) {
        console.error('❌ Content extraction failed:', error);
        
        // Show specific error message
        showFallbackFlashcards(
            `Content extraction failed: ${error.message}. ` +
            'This might be because: ' +
            '• The file content is too short or unclear\n' +
            '• The backend AI service is not configured\n' +
            '• The file format cannot be processed\n\n' +
            'Please check that your backend is running and has a valid Gemini API key.'
        );
    }
}

// Create mock flashcards for testing
function createMockFlashcards(filename = 'Your_File') {
    console.log('🎭 Creating mock flashcards for testing...');
    
    const mockFlashcards = [
        {
            front: "What is the definition of Machine Learning?",
            back: "Machine Learning is a subset of artificial intelligence that enables systems to learn and improve from experience without being explicitly programmed.",
            category: "Definition"
        },
        {
            front: "What are the three main types of Machine Learning?",
            back: "The three main types are: Supervised Learning, Unsupervised Learning, and Reinforcement Learning.",
            category: "Classification"
        },
        {
            front: "What is supervised learning?",
            back: "Supervised learning uses labeled datasets to train algorithms that classify data or predict outcomes accurately.",
            category: "Concept"
        },
        {
            front: "What is the difference between classification and regression?",
            back: "Classification predicts categorical labels, while regression predicts continuous numerical values.",
            category: "Comparison"
        },
        {
            front: "What is overfitting in machine learning?",
            back: "Overfitting occurs when a model learns the training data too well, including noise and outliers, reducing its performance on new data.",
            category: "Problem"
        },
        {
            front: "What is a neural network?",
            back: "A neural network is a series of algorithms that endeavors to recognize underlying relationships in a set of data through a process that mimics how the human brain operates.",
            category: "Definition"
        },
        {
            front: "What is the purpose of activation functions in neural networks?",
            back: "Activation functions introduce non-linear properties to the network, allowing it to learn complex patterns and relationships in data.",
            category: "Concept"
        },
        {
            front: "What is gradient descent?",
            back: "Gradient descent is an optimization algorithm used to minimize the loss function by iteratively moving toward the steepest descent as defined by the negative of the gradient.",
            category: "Algorithm"
        }
    ];
    
    updateFlashcardsSection({
        flashcards: mockFlashcards,
        num_cards: mockFlashcards.length,
        filename: filename,
        isMock: true
    });
}

// Update flashcards section
function updateFlashcardsSection(flashcardsResult) {
    const flashcardsContent = document.getElementById('flashcardsContent');
    flashcardsContent.innerHTML = '';
    
    // Extract flashcards array from response
    const flashcards = flashcardsResult.flashcards || flashcardsResult.cards || flashcardsResult;
    const numCards = flashcards.length;
    const filename = flashcardsResult.filename || 'Your File';
    
    if (flashcards && numCards > 0) {
        const flashcardsContainer = document.createElement('div');
        flashcardsContainer.className = 'flashcards-container';
        
        // Add file info badge
        const fileInfo = document.createElement('div');
        fileInfo.style.textAlign = 'center';
        fileInfo.style.marginBottom = '15px';
        fileInfo.innerHTML = `
            <div style="display: inline-block; padding: 8px 16px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border-radius: 20px; font-size: 0.9rem;">
                <i class="fas fa-file-alt"></i> ${filename} • ${numCards} cards generated
            </div>
        `;
        flashcardsContainer.appendChild(fileInfo);
        
        // Flashcard stats
        const statsElement = document.createElement('div');
        statsElement.className = 'flashcard-stats';
        statsElement.innerHTML = `
            <div class="flashcard-stat">
                <div class="flashcard-stat-value">${numCards}</div>
                <div class="flashcard-stat-label">Total Cards</div>
            </div>
            <div class="flashcard-stat">
                <div class="flashcard-stat-value" id="flashcardCurrent">1</div>
                <div class="flashcard-stat-label">Current Card</div>
            </div>
            <div class="flashcard-stat">
                <div class="flashcard-stat-value" id="flashcardMastered">0</div>
                <div class="flashcard-stat-label">Mastered</div>
            </div>
        `;
        
        flashcardsContainer.appendChild(statsElement);
        
        // Flashcard element
        const flashcardElement = document.createElement('div');
        flashcardElement.className = 'flashcard';
        flashcardElement.id = 'currentFlashcard';
        flashcardElement.innerHTML = `
            <div class="flashcard-inner">
                <div class="flashcard-front">
                    <div class="flashcard-category" id="flashcardCategory">General</div>
                    <div class="flashcard-content" id="flashcardFront">Loading...</div>
                    <div class="flashcard-hint">
                        <i class="fas fa-sync-alt"></i> Click to flip
                    </div>
                </div>
                <div class="flashcard-back">
                    <div class="flashcard-content" id="flashcardBack">Loading...</div>
                </div>
            </div>
        `;
        flashcardsContainer.appendChild(flashcardElement);
        
        // Flashcard controls
        const controlsElement = document.createElement('div');
        controlsElement.className = 'flashcard-controls';
        controlsElement.innerHTML = `
            <button class="flashcard-btn flashcard-prev" id="prevFlashcard" disabled>
                <i class="fas fa-arrow-left"></i> Previous
            </button>
            <button class="flashcard-btn flashcard-next" id="nextFlashcard">
                Next <i class="fas fa-arrow-right"></i>
            </button>
        `;
        flashcardsContainer.appendChild(controlsElement);
        
        // Difficulty rating
        const difficultyElement = document.createElement('div');
        difficultyElement.className = 'flashcard-difficulty';
        difficultyElement.innerHTML = `
            <p>How well did you know this?</p>
            <button class="difficulty-btn difficulty-easy" data-difficulty="easy">
                <i class="fas fa-smile"></i> Easy
            </button>
            <button class="difficulty-btn difficulty-medium" data-difficulty="medium">
                <i class="fas fa-meh"></i> Medium
            </button>
            <button class="difficulty-btn difficulty-hard" data-difficulty="hard">
                <i class="fas fa-frown"></i> Hard
            </button>
        `;
        flashcardsContainer.appendChild(difficultyElement);
        
        // Progress bar
        const progressElement = document.createElement('div');
        progressElement.className = 'flashcard-progress';
        progressElement.innerHTML = `
            <div class="flashcard-progress-bar">
                <div class="flashcard-progress-fill" id="flashcardProgressBar" style="width: 0%"></div>
            </div>
            <div id="flashcardProgressText">0% Complete</div>
        `;
        flashcardsContainer.appendChild(progressElement);
        
        flashcardsContent.appendChild(flashcardsContainer);
        
        // Initialize flashcard state
        window.flashcardState = {
            cards: flashcards,
            currentIndex: 0,
            mastered: 0,
            difficulty: Array(numCards).fill(null)
        };
        
        // Display first flashcard
        displayFlashcard(0);
        
        // Add event listeners
        flashcardElement.addEventListener('click', flipFlashcard);
        document.getElementById('prevFlashcard').addEventListener('click', prevFlashcard);
        document.getElementById('nextFlashcard').addEventListener('click', nextFlashcard);
        
        document.querySelectorAll('.difficulty-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                rateFlashcardDifficulty(this.getAttribute('data-difficulty'));
            });
        });
        
        console.log(`✅ Successfully loaded ${numCards} flashcards from ${filename}`);
    } else {
        console.warn('❌ No flashcards found in response:', flashcardsResult);
        showFallbackFlashcards('No flashcards were generated from your file. The content might be too short or not suitable for flashcard generation.');
    }
}

// Display a specific flashcard
function displayFlashcard(index) {
    const state = window.flashcardState;
    const card = state.cards[index];
    const flashcardElement = document.getElementById('currentFlashcard');
    
    // Reset flip state
    flashcardElement.classList.remove('flipped');
    
    // Update content
    document.getElementById('flashcardCategory').textContent = card.category || 'General';
    document.getElementById('flashcardFront').textContent = card.front;
    document.getElementById('flashcardBack').textContent = card.back;
    
    // Update current card indicator
    document.getElementById('flashcardCurrent').textContent = index + 1;
    
    // Update progress
    updateFlashcardProgress();
    
    // Update button states
    document.getElementById('prevFlashcard').disabled = index === 0;
    document.getElementById('nextFlashcard').disabled = index === state.cards.length - 1;
    
    // Update difficulty buttons
    updateDifficultyButtons(index);
}

// Flip flashcard
function flipFlashcard() {
    this.classList.toggle('flipped');
}

// Navigate to previous flashcard
function prevFlashcard() {
    const state = window.flashcardState;
    if (state.currentIndex > 0) {
        state.currentIndex--;
        displayFlashcard(state.currentIndex);
    }
}

// Navigate to next flashcard
function nextFlashcard() {
    const state = window.flashcardState;
    if (state.currentIndex < state.cards.length - 1) {
        state.currentIndex++;
        displayFlashcard(state.currentIndex);
    }
}

// Rate flashcard difficulty
function rateFlashcardDifficulty(difficulty) {
    const state = window.flashcardState;
    const currentIndex = state.currentIndex;
    
    // Mark as mastered if rated easy
    if (difficulty === 'easy' && state.difficulty[currentIndex] !== 'easy') {
        state.mastered++;
        document.getElementById('flashcardMastered').textContent = state.mastered;
    }
    
    // Update difficulty rating
    state.difficulty[currentIndex] = difficulty;
    
    // Move to next card if not the last one
    if (state.currentIndex < state.cards.length - 1) {
        setTimeout(() => {
            state.currentIndex++;
            displayFlashcard(state.currentIndex);
        }, 500);
    } else {
        // Show completion message if all cards are rated
        if (state.difficulty.every(d => d !== null)) {
            showFlashcardResults();
        }
    }
}

// Update difficulty buttons
function updateDifficultyButtons(index) {
    const state = window.flashcardState;
    const currentDifficulty = state.difficulty[index];
    
    document.querySelectorAll('.difficulty-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-difficulty') === currentDifficulty) {
            btn.classList.add('active');
        }
    });
}

// Update flashcard progress
function updateFlashcardProgress() {
    const state = window.flashcardState;
    const progress = ((state.currentIndex + 1) / state.cards.length) * 100;
    
    document.getElementById('flashcardProgressBar').style.width = `${progress}%`;
    document.getElementById('flashcardProgressText').textContent = 
        `${Math.round(progress)}% Complete`;
}

// Show flashcard results
function showFlashcardResults() {
    const state = window.flashcardState;
    const masteredPercentage = Math.round((state.mastered / state.cards.length) * 100);
    
    const resultsElement = document.createElement('div');
    resultsElement.className = 'flashcard-results';
    resultsElement.innerHTML = `
        <div class="flashcard-results-score">${masteredPercentage}%</div>
        <div class="flashcard-results-message">
            ${masteredPercentage >= 70 ? 
                '🎉 Great job! You\'ve mastered most of the material!' : 
                '💪 Keep practicing to improve your knowledge!'}
        </div>
        <p>You mastered ${state.mastered} out of ${state.cards.length} flashcards.</p>
        <button class="btn btn-primary" onclick="restartFlashcards()">
            <i class="fas fa-redo"></i> Review Again
        </button>
    `;
    
    document.querySelector('.flashcards-container').appendChild(resultsElement);
}

// Restart flashcards
function restartFlashcards() {
    const state = window.flashcardState;
    state.currentIndex = 0;
    state.mastered = 0;
    state.difficulty = Array(state.cards.length).fill(null);
    
    document.getElementById('flashcardMastered').textContent = '0';
    document.querySelector('.flashcard-results')?.remove();
    
    displayFlashcard(0);
}

// Enhanced fallback with specific error messages
function showFallbackFlashcards(errorMessage = 'We couldn\'t generate flashcards from your file.') {
    const flashcardsContent = document.getElementById('flashcardsContent');
    flashcardsContent.innerHTML = `
        <div class="flashcard-empty-state">
            <div class="empty-state-icon">
                <i class="fas fa-id-card"></i>
            </div>
            <h3>Flashcards Not Available</h3>
            <p>${errorMessage}</p>
            <p>This might be because:</p>
            <ul style="text-align: left; display: inline-block; margin: 1rem auto;">
                <li>The file content is too short (needs at least 200-300 words)</li>
                <li>The file doesn't contain clear concepts or definitions</li>
                <li>The backend server is not running or unreachable</li>
                <li>The file format isn't fully supported yet</li>
            </ul>
            <div class="debug-actions" style="margin-top: 1.5rem;">
                <button class="btn btn-primary" onclick="retryFlashcardGeneration()">
                    <i class="fas fa-redo"></i> Retry Generation
                </button>
                <button class="btn btn-outline" onclick="testFlashcardEndpoint()">
                    <i class="fas fa-vial"></i> Test Connection
                </button>
                <button class="btn btn-outline" onclick="document.querySelector('#upload').scrollIntoView({ behavior: 'smooth' })">
                    <i class="fas fa-upload"></i> Try Another File
                </button>
            </div>
            <div id="debugInfo" style="display: none; margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px; text-align: left; max-width: 600px; margin-left: auto; margin-right: auto;">
                <h4 style="margin-top: 0;">Debug Information:</h4>
                <pre id="debugContent" style="white-space: pre-wrap; font-size: 0.85rem; background: white; padding: 10px; border-radius: 4px; overflow-x: auto;"></pre>
            </div>
        </div>
    `;
}

// Retry flashcard generation function
async function retryFlashcardGeneration() {
    const fileInput = document.querySelector('input[type="file"]');
    if (fileInput && fileInput.files.length > 0) {
        await generateFlashcardsFromFile(fileInput.files[0]);
    } else {
        alert('Please upload a file first by going back to the upload section.');
        document.querySelector('#upload').scrollIntoView({ behavior: 'smooth' });
    }
}

// Test the flashcard endpoint directly
async function testFlashcardEndpoint() {
    console.log('🧪 Testing flashcard endpoint...');
    
    const debugInfo = document.getElementById('debugInfo');
    const debugContent = document.getElementById('debugContent');
    
    if (debugInfo && debugContent) {
        debugInfo.style.display = 'block';
        debugContent.textContent = 'Testing connection...';
    }
    
    try {
        // Test if backend is reachable
        const healthCheck = await fetch('http://localhost:8000/', {
            method: 'GET'
        });
        
        const isBackendUp = healthCheck.ok;
        
        if (debugInfo && debugContent) {
            debugContent.textContent = `Backend Status: ${isBackendUp ? '✅ Online' : '❌ Offline'}\n`;
            debugContent.textContent += `Health Check: ${healthCheck.status}\n`;
            debugContent.textContent += `Endpoint: http://localhost:8000/study/generate-flashcards\n\n`;
            
            if (!isBackendUp) {
                debugContent.textContent += 'Please make sure your FastAPI backend is running on port 8000.\n';
                debugContent.textContent += 'Run: python main.py (or uvicorn main:app --reload)';
            } else {
                debugContent.textContent += 'Backend is running! Try uploading a file to generate flashcards.';
            }
        }
        
        console.log('✅ Backend test complete:', healthCheck.status);
    } catch (error) {
        console.error('❌ Test failed:', error);
        if (debugInfo && debugContent) {
            debugInfo.style.display = 'block';
            debugContent.textContent = `❌ Connection Error: ${error.message}\n\n`;
            debugContent.textContent += 'Backend appears to be offline or unreachable.\n';
            debugContent.textContent += 'Please ensure:\n';
            debugContent.textContent += '1. Backend server is running (python main.py)\n';
            debugContent.textContent += '2. Server is on http://localhost:8000\n';
            debugContent.textContent += '3. CORS is properly configured\n';
            debugContent.textContent += '4. No firewall blocking the connection';
        }
    }
}

// Enhanced Quiz Section Update
function updateQuizSection(quizResult) {
    const quizContent = document.querySelector('.quiz-content');
    quizContent.innerHTML = '';
    
    // Quiz Header with Stats
    const quizHeader = document.createElement('div');
    quizHeader.className = 'quiz-header';
    quizHeader.innerHTML = `
        <div class="quiz-stats-container">
            <div class="quiz-stat-card">
                <i class="fas fa-file-alt"></i>
                <div class="quiz-stat-info">
                    <span class="quiz-stat-label">File</span>
                    <span class="quiz-stat-value">${quizResult.filename}</span>
                </div>
            </div>
            <div class="quiz-stat-card">
                <i class="fas fa-question-circle"></i>
                <div class="quiz-stat-info">
                    <span class="quiz-stat-label">Questions</span>
                    <span class="quiz-stat-value">${quizResult.num_questions}</span>
                </div>
            </div>
            <div class="quiz-stat-card">
                <i class="fas fa-chart-line"></i>
                <div class="quiz-stat-info">
                    <span class="quiz-stat-label">Progress</span>
                    <span class="quiz-stat-value" id="quizProgress">0/${quizResult.num_questions}</span>
                </div>
            </div>
        </div>
        <div class="quiz-progress-bar">
            <div class="quiz-progress-fill" id="quizProgressBar" style="width: 0%"></div>
        </div>
    `;
    quizContent.appendChild(quizHeader);

    // Quiz Container
    const quizContainer = document.createElement('div');
    quizContainer.className = 'quiz-questions-container';
    
    if (quizResult.quiz && quizResult.quiz.length > 0) {
        quizResult.quiz.forEach((question, index) => {
            const quizItem = createEnhancedQuizItem(question, index, quizResult.num_questions);
            quizContainer.appendChild(quizItem);
        });
        
        quizContent.appendChild(quizContainer);
        
        // Add Submit Quiz Button
        const submitContainer = document.createElement('div');
        submitContainer.className = 'quiz-submit-container';
        submitContainer.innerHTML = `
            <button class="btn btn-primary btn-large quiz-submit-btn" id="submitQuizBtn" disabled>
                <i class="fas fa-check-circle"></i>
                Submit Quiz
            </button>
            <div class="quiz-results-summary" id="quizResultsSummary" style="display: none;"></div>
        `;
        quizContent.appendChild(submitContainer);
        
        // Initialize quiz state
        window.quizState = {
            answers: {},
            totalQuestions: quizResult.num_questions,
            correctAnswers: quizResult.quiz.map(q => q.correct_answer)
        };
        
        // Add event listeners
        setTimeout(() => {
            document.querySelectorAll('.quiz-option-enhanced').forEach(option => {
                option.addEventListener('click', handleEnhancedQuizOptionClick);
            });
            
            document.getElementById('submitQuizBtn').addEventListener('click', submitQuiz);
        }, 100);
    } else {
        showFallbackQuiz();
    }
}

// Create Enhanced Quiz Item
function createEnhancedQuizItem(question, index, total) {
    const quizItem = document.createElement('div');
    quizItem.className = 'quiz-item-enhanced';
    quizItem.setAttribute('data-question-index', index);
    
    const optionLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
    
    quizItem.innerHTML = `
        <div class="quiz-question-header">
            <span class="quiz-question-number">Question ${index + 1}/${total}</span>
            <span class="quiz-question-status" data-status="unanswered">
                <i class="fas fa-circle"></i> Unanswered
            </span>
        </div>
        <div class="quiz-question-text">${question.question}</div>
        <div class="quiz-options-grid">
            ${question.options.map((option, optIndex) => `
                <div class="quiz-option-enhanced" 
                     data-question="${index}" 
                     data-option="${optIndex}"
                     data-option-letter="${optionLetters[optIndex]}">
                    <div class="quiz-option-letter">${optionLetters[optIndex]}</div>
                    <div class="quiz-option-text">${option}</div>
                    <div class="quiz-option-indicator">
                        <i class="fas fa-check"></i>
                    </div>
                </div>
            `).join('')}
        </div>
        <div class="quiz-explanation-box" style="display: none;">
            <div class="quiz-explanation-header">
                <i class="fas fa-lightbulb"></i>
                <span>Explanation</span>
            </div>
            <div class="quiz-explanation-text">${question.explanation}</div>
        </div>
    `;
    
    return quizItem;
}

// Enhanced Quiz Option Click Handler
function handleEnhancedQuizOptionClick(event) {
    const optionElement = event.currentTarget;
    const questionIndex = parseInt(optionElement.getAttribute('data-question'));
    const optionIndex = parseInt(optionElement.getAttribute('data-option'));
    
    const quizItem = optionElement.closest('.quiz-item-enhanced');
    const options = quizItem.querySelectorAll('.quiz-option-enhanced');
    const statusElement = quizItem.querySelector('.quiz-question-status');
    
    // Remove previous selections
    options.forEach(opt => {
        opt.classList.remove('selected');
    });
    
    // Select current option
    optionElement.classList.add('selected');
    
    // Update status
    statusElement.setAttribute('data-status', 'answered');
    statusElement.innerHTML = '<i class="fas fa-check-circle"></i> Answered';
    
    // Store answer
    window.quizState.answers[questionIndex] = optionIndex;
    
    // Update progress
    updateQuizProgress();
    
    // Enable submit button if all questions answered
    const answeredCount = Object.keys(window.quizState.answers).length;
    const submitBtn = document.getElementById('submitQuizBtn');
    if (answeredCount === window.quizState.totalQuestions) {
        submitBtn.disabled = false;
        submitBtn.classList.add('pulse-animation');
    }
}

// Update Quiz Progress
function updateQuizProgress() {
    const answeredCount = Object.keys(window.quizState.answers).length;
    const total = window.quizState.totalQuestions;
    const percentage = (answeredCount / total) * 100;
    
    document.getElementById('quizProgress').textContent = `${answeredCount}/${total}`;
    document.getElementById('quizProgressBar').style.width = `${percentage}%`;
}

// Submit Quiz
function submitQuiz() {
    let correctCount = 0;
    const total = window.quizState.totalQuestions;
    
    // Check each answer
    Object.keys(window.quizState.answers).forEach(questionIndex => {
        const userAnswer = window.quizState.answers[questionIndex];
        const correctAnswer = window.quizState.correctAnswers[questionIndex];
        const quizItem = document.querySelector(`[data-question-index="${questionIndex}"]`);
        const options = quizItem.querySelectorAll('.quiz-option-enhanced');
        const explanation = quizItem.querySelector('.quiz-explanation-box');
        
        // Show explanation
        explanation.style.display = 'block';
        
        // Highlight correct and incorrect answers
        options.forEach((option, index) => {
            option.style.pointerEvents = 'none';
            
            if (index === correctAnswer) {
                option.classList.add('correct-answer');
            }
            
            if (index === userAnswer && userAnswer !== correctAnswer) {
                option.classList.add('wrong-answer');
            }
            
            if (index === userAnswer && userAnswer === correctAnswer) {
                option.classList.add('correct-answer');
                correctCount++;
            }
        });
    });
    
    // Calculate score
    const score = Math.round((correctCount / total) * 100);
    
    // Show results
    const resultsElement = document.getElementById('quizResultsSummary');
    resultsElement.style.display = 'block';
    resultsElement.innerHTML = `
        <div class="quiz-results-card">
            <div class="quiz-results-score">
                <div class="score-circle ${score >= 70 ? 'score-pass' : 'score-fail'}">
                    <svg width="120" height="120">
                        <circle cx="60" cy="60" r="54" fill="none" stroke="#e5e7eb" stroke-width="8"/>
                        <circle cx="60" cy="60" r="54" fill="none" 
                                stroke="${score >= 70 ? '#10b981' : '#ef4444'}" 
                                stroke-width="8"
                                stroke-dasharray="${(score / 100) * 339.292} 339.292"
                                transform="rotate(-90 60 60)"
                                style="transition: stroke-dasharray 1s ease-out"/>
                    </svg>
                    <div class="score-text">
                        <span class="score-percentage">${score}%</span>
                        <span class="score-label">Score</span>
                    </div>
                </div>
            </div>
            <div class="quiz-results-details">
                <h3>${score >= 70 ? '🎉 Great Job!' : '💪 Keep Practicing!'}</h3>
                <div class="results-stats">
                    <div class="result-stat">
                        <i class="fas fa-check-circle" style="color: #10b981;"></i>
                        <span><strong>${correctCount}</strong> Correct</span>
                    </div>
                    <div class="result-stat">
                        <i class="fas fa-times-circle" style="color: #ef4444;"></i>
                        <span><strong>${total - correctCount}</strong> Incorrect</span>
                    </div>
                    <div class="result-stat">
                        <i class="fas fa-chart-bar" style="color: #6366f1;"></i>
                        <span><strong>${total}</strong> Total</span>
                    </div>
                </div>
                <button class="btn btn-outline retry-quiz-btn" onclick="location.reload()">
                    <i class="fas fa-redo"></i> Try Another Quiz
                </button>
            </div>
        </div>
    `;
    
    // Disable submit button
    const submitBtn = document.getElementById('submitQuizBtn');
    submitBtn.disabled = true;
    submitBtn.classList.remove('pulse-animation');
    
    // Scroll to results
    resultsElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Fallback quiz
function showFallbackQuiz() {
    const quizContent = document.querySelector('.quiz-content');
    quizContent.innerHTML = `
        <div class="quiz-empty-state">
            <div class="empty-state-icon">
                <i class="fas fa-clipboard-list"></i>
            </div>
            <h3>Ready to Test Your Knowledge?</h3>
            <p>Upload a PDF or text file to generate an interactive quiz with instant feedback and explanations.</p>
            <button class="btn btn-primary btn-large" onclick="document.querySelector('#upload').scrollIntoView({ behavior: 'smooth' })">
                <i class="fas fa-upload"></i> Upload File to Start
            </button>
        </div>
    `;
}

// Update summary section
function updateSummarySection(result) {
    const summaryContent = document.getElementById('summaryContent');
    summaryContent.innerHTML = '';
    
    const fileInfo = document.createElement('div');
    fileInfo.style.marginBottom = '20px';
    fileInfo.style.padding = '15px';
    fileInfo.style.background = '#f8f9fa';
    fileInfo.style.borderRadius = '8px';
    fileInfo.style.borderLeft = '4px solid var(--success)';
    fileInfo.innerHTML = `
        <strong>File:</strong> ${result.filename} | 
        <strong>Text length:</strong> ${result.text_length} characters
    `;
    summaryContent.appendChild(fileInfo);

    if (result.summary) {
        const lines = result.summary.split('\n').filter(line => line.trim().length > 0);
        
        lines.forEach(line => {
            if (line.startsWith('# ')) {
                const title = document.createElement('h4');
                title.style.color = 'var(--primary)';
                title.style.margin = '1.5rem 0 1rem 0';
                title.style.fontSize = '1.3rem';
                title.textContent = line.replace('# ', '');
                summaryContent.appendChild(title);
            } else if (line.startsWith('## ')) {
                const subtitle = document.createElement('h5');
                subtitle.style.color = 'var(--secondary)';
                subtitle.style.margin = '1.2rem 0 0.8rem 0';
                subtitle.style.fontSize = '1.1rem';
                subtitle.textContent = line.replace('## ', '');
                summaryContent.appendChild(subtitle);
            } else if (line.startsWith('- ') || line.startsWith('* ')) {
                const listItem = document.createElement('div');
                listItem.className = 'summary-point';
                listItem.textContent = line.replace(/^[-*] /, '');
                summaryContent.appendChild(listItem);
            } else {
                const paragraph = document.createElement('p');
                paragraph.style.marginBottom = '1rem';
                paragraph.style.lineHeight = '1.6';
                paragraph.textContent = line;
                summaryContent.appendChild(paragraph);
            }
        });
    } else {
        const noSummary = document.createElement('div');
        noSummary.style.textAlign = 'center';
        noSummary.style.padding = '2rem';
        noSummary.style.color = 'var(--gray)';
        noSummary.innerHTML = `
            <i class="fas fa-info-circle" style="font-size: 2rem; margin-bottom: 1rem;"></i>
            <p>No summary available for this file.</p>
        `;
        summaryContent.appendChild(noSummary);
    }

    const summaryTitle = document.querySelector('#summary h3');
    summaryTitle.textContent = `Summary of ${result.filename}`;
}

// Question asking functionality
const askButton = document.getElementById('askButton');
const questionInput = document.getElementById('questionInput');

askButton.addEventListener('click', async () => {
    const question = questionInput.value.trim();
    if (question) {
        await askQuestion(question);
    }
});

questionInput.addEventListener('keypress', async (e) => {
    if (e.key === 'Enter') {
        const question = questionInput.value.trim();
        if (question) {
            await askQuestion(question);
        }
    }
});

// ----------------------
// other JS code here...
// upload code
// tabs code
// backend connection code
// ----------------------

// 1) Your askQuestion function
async function askQuestion(question) {
    const qaContent = document.getElementById('qaContent');

    const newQaItem = document.createElement('div');
    newQaItem.className = 'qa-item';
    newQaItem.innerHTML = `
        <div class="question">${question}</div>
        <div class="answer loading">Thinking...</div>
    `;
    qaContent.insertBefore(newQaItem, qaContent.firstChild);

    try {
        const response = await fetch("http://localhost:8000/study/ask/", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ question })
        });

        if (!response.ok) {
            throw new Error("Failed to get answer from backend.");
        }

        const data = await response.json();

        newQaItem.querySelector(".answer").innerText = data.answer;

    } catch (err) {
        newQaItem.querySelector(".answer").innerText =
            "❌ Error: Could not get answer from AI.";
        console.error(err);
    }

    document.getElementById("questionInput").value = "";
}
    

// 2) PLACE THIS AT THE BOTTOM — ONLY ONCE
document.getElementById("askButton").addEventListener("click", () => {
    const questionInput = document.getElementById("questionInput");
    const question = questionInput.value.trim();

    if (question === "") return;

    askQuestion(question);
});

