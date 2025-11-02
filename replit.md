# WhatWouldJesusDo (WWJD) - AI Spiritual Guidance App

## Overview
A publicly accessible AI-powered spiritual guidance application where users receive compassionate, personalized wisdom from a Jesus-like AI companion. The app features streaming responses, text-to-speech narration, customizable persona settings, automatic Bible verse integration, goal-focused conversations, user goal tracking, and **"Talk with X"** feature for conversations with major religious figures. No login required - instant access for everyone. All controls are prominently visible on the main page for easy access.

## Architecture

### Frontend (React + TypeScript)
- **No Authentication Required**: App is publicly accessible without any login. Users land directly on chat interface.
- **3-Column Layout**: Far-left column (160px) for religious figures in 2-column grid, middle sidebar for persona settings/goals, right area for main chat
- **Chat Interface**: Real-time streaming message display with sacred design aesthetics. **Animated Jesus Icon** in header spins during AI response generation.
- **"Talk with X" Feature**: Dedicated far-left column displays clickable religious figures (icon + name). Clicking opens popup dialog for personalized conversations with that figure. Each figure has unique voice, viewpoint, and spinning icon during response generation.
- **Persona Settings (ALL VISIBLE IN LEFT SIDEBAR)**: 9 customizable controls to adjust AI personality
  - Spiritual Voice Type (**Normal**, Gentle, Tough Love, Scholar, Therapist, Plainspoken, **African American Church**)
  - Intelligence Level (1-10 slider: Simple → Theological)
  - Emotional Tone (1-10 slider: Logical → Pastoral)
  - Voice Gender (Masculine, Feminine, Neutral)
  - Formality (Casual, Neutral, Biblical/King James)
  - **Background Scene**: Choose from 9 sacred backgrounds (Divine Sky, Jesus, Jesus with Apostles, Jesus on Cross, Jesus with Mary Magdalene, Baby Jesus, Jesus Healing Leper, Jesus Protecting Woman, Jesus in Temple)
  - **Response Length (1-200 lines)**: Manual input field for precise control of response length
  - **Focus on Goals Toggle**: When enabled, AI centers conversations on goal progress and asks how user is advancing toward their spiritual goals
  - **Narrate Responses Toggle**: When enabled, AI responses are automatically read aloud using text-to-speech
- **Goals Management (VISIBLE IN LEFT SIDEBAR)**: Users can set and track spiritual goals with inline add/delete functionality
- **Theme Support**: Light/dark mode with sacred color palette
- **Sacred Design**: 9 selectable biblical scene backgrounds (AI-generated sacred imagery), elegant typography (Cormoant Garamond, Crimson Text, Inter)

### Backend (Express + Node.js)
- **Session-Based Storage**: Express sessions with auto-generated guest user IDs (no authentication required)
- **Streaming SSE**: Server-Sent Events for real-time AI response streaming
- **Dynamic Prompts**: System prompts generated based on user's persona settings, goals, and Focus on Goals toggle
- **Goal-Focused Prompting**: When enabled, AI is instructed to ask about goal progress and center responses on helping user achieve their specific goals
- **Bible Verse Matching**: Keyword-based matching from curated KJV verses
- **PostgreSQL Database**: Persistent storage for guest users, settings, goals, conversations, and messages per browser session

### Database Schema
- `users`: Guest user records (auto-generated per browser session with format `guest_{timestamp}_{random}`)
- `persona_settings`: Customizable AI personality preferences including focusOnGoals, enableNarration toggles, and backgroundImage selection
- `goals`: User spiritual goals
- `conversations`: Chat sessions (main WWJD chat)
- `messages`: Individual chat messages with Bible verses (main WWJD chat)
- **`figures`**: Religious figures database (id, name, title, description, icon, systemPrompt, sortOrder)
- **`figureConversations`**: User conversations with specific religious figures (isolated from main WWJD chat)
- **`figureMessages`**: Messages in figure conversations (completely separate from main chat messages)

## Tech Stack
- **Frontend**: React, TypeScript, Wouter, TanStack Query, Shadcn UI, Tailwind CSS
- **Backend**: Express.js, Drizzle ORM, PostgreSQL (Neon)
- **AI**: OpenAI GPT-4o (primary) with Anthropic Claude Sonnet 3.5 (backup/fallback)
- **Streaming**: Server-Sent Events (SSE)
- **Text-to-Speech**: Azure Speech Service (Microsoft Cognitive Services)

## Key Features
1. **Public Access**: No login required - instant access for all users with secure session-based storage
2. **Prominent UI Controls**: ALL persona settings and goals are DIRECTLY VISIBLE in left sidebar - no hidden dialogs
3. **AI Streaming Responses**: Word-by-word text generation (no canned responses)
4. **Animated Jesus Icon**: Prominent smiling Jesus icon in header that spins during AI response generation with visual indicators
5. **Text-to-Speech Narration**: AI responses can be automatically read aloud using Azure Speech Service with high-quality neural voices
6. **Bible Verse Integration**: Every AI response ends with a relevant KJV scripture
7. **Intelligence-Aware Quotes**: Massive quote collection spanning Bible verses, church fathers, mystics, philosophers, theologians - filtered by intelligence level (simple quotes 1-3, medium 4-6, complex theological 7-10)
8. **Persona Customization**: 9 adjustable settings including African American Church voice that modify AI behavior dramatically
9. **Background Customization**: 9 sacred biblical scene backgrounds to choose from, dynamically applied to the chat interface
10. **Goal-Focused Mode**: Toggle to make AI center conversations on user's spiritual goals, asking about progress and providing goal-specific guidance
11. **Response Length Control**: Manual 1-200 line input - enforced via server-side line counting that stops streaming at exact limit
12. **Goal Tracking**: Users set spiritual goals that inform AI guidance
13. **Conversation Persistence**: All chats saved to database per browser session (persists across page refreshes)
14. **Sacred UI**: Beautiful, reverent design with Christian imagery
15. **Dark Mode**: Full light/dark theme support

## User Journey
1. User opens app and lands DIRECTLY on chat interface (no login required)
2. User sees main chat interface with ALL controls visible in left sidebar
3. User can customize persona settings (voice including African American, intelligence, emotion, gender, formality, background scene, length, narration)
4. User can add spiritual goals directly in sidebar
5. User can toggle "Focus on Goals" to center conversations on goal progress
6. User can toggle "Narrate Responses" to hear AI responses read aloud
7. User types a question in the chat
8. AI streams a personalized response based on settings and goals (asks about goal progress if Focus on Goals is enabled)
9. Response automatically includes a relevant Bible verse
10. If narration enabled, response is read aloud via text-to-speech (with stop control)
11. All conversations and settings are saved to browser session (persists across page refreshes)

## Current Figures (18 Total)
1. **Abraham** - Father of Faith, patriarch who walked with God
2. **Aristotle** - Greek philosopher using reason to understand virtue
3. **Thomas Aquinas** - Dominican theologian uniting faith and reason
4. **Augustine of Hippo** - Bishop and church father, theologian of grace
5. **Billy Graham** - American evangelist preaching simple gospel
6. **C.S. Lewis** - British writer and apologist
7. **David** - King of Israel, psalmist-warrior
8. **Jesus Christ** - The Messiah, Son of God
9. **John-Michael Kuczynski** - Secular philosopher explaining religion psychoanalytically (15,171 chars - trained on 4 complete sources: AA Theory, Religion Chapter, Pragmatism Paper, Kant Writings)
10. **Martin Luther** - Protestant Reformer who discovered grace
11. **Randal Johnson** - Stress elimination expert
12. **Gottfried Wilhelm Leibniz** - German philosopher defending the best of all possible worlds
13. **Moses Maimonides (Rambam)** - Medieval Jewish philosopher harmonizing reason and Torah
14. **William of Ockham** - English Franciscan friar who separated faith from reason with his razor
15. **Baruch Spinoza** - Dutch-Jewish philosopher equating God with Nature (pantheism)
16. **Walter Terence Stace** - British philosopher revealing universal mystical core of all religions
17. **William James** - American psychologist studying religion through experience and pragmatism
18. **Sigmund Freud** - Austrian neurologist explaining religion as wish-fulfillment and neurosis

## Development Notes
- **Public Access Architecture**: No authentication - app uses express-session with auto-generated guest user IDs (format: `guest_{timestamp}_{random}`)
- **Session Security**: SESSION_SECRET is mandatory (fails fast if missing), secure cookies in production (HTTPS-only), sameSite: 'lax' for CSRF protection
- **Guest User Strategy**: Each browser session gets a unique guest user created in database to maintain foreign key integrity
- **UI Philosophy**: ALL controls and goals are DIRECTLY VISIBLE on main page in left sidebar - user demanded high visibility (no buried dialogs)
- No mock data - all features use real database and AI
- **Streaming SSE Implementation**: Backend sends chunks immediately via SSE with res.flushHeaders() and socket.uncork() for real-time delivery
  - **Development Mode**: Vite dev proxy buffers SSE responses causing delayed display (known limitation, affects dev only)
  - **Production Mode**: No buffering - streaming works perfectly with word-by-word display as intended
  - Backend verified streaming correctly (curl tests show immediate chunk delivery)
- **Conversation Memory**: Full conversation history sent to AI - fetches ALL previous messages from database and includes them in context, enabling continuous dialogue where AI remembers everything said
- Bible verses selected via keyword matching from curated collection
- System prompt dynamically built for each request based on user preferences AND focusOnGoals setting
- **Focus on Goals**: When enabled, prompt instructs AI to START by asking about goal progress and center all guidance on user's specific goals
- **Response length enforced via server-side line counting**: Stops streaming exactly when requested line count (1-200) is reached, using streamedLength tracking to ensure streamed and persisted content match
- **Voice diversity**: 7 distinct voices including Normal (balanced/friendly), African American Church (Black preaching tradition), Gentle, Tough Love, Scholar, Therapist, Plainspoken
- Personality differences are EXTREME - tough vs gentle, intelligence 1 vs 10, emotional 1 vs 10, African American vs Biblical produce dramatically different responses
- Design follows "sacred minimalism" aesthetic guidelines
- **Text-to-Speech Implementation**: Uses Azure Speech Service SDK with voice gender matching (en-US-GuyNeural for masculine, en-US-JennyNeural for feminine, en-US-AriaNeural for neutral), backend synthesis for high-quality audio, automatic cleanup, and stop controls
- **Animated Jesus Icon**: Large (64px) smiling Jesus icon in header that spins using Tailwind's animate-spin class when isStreaming state is true, includes pulsing border effect for additional visual feedback during AI response generation
- **Intelligence-Aware Quote System**: Quotes have optional intelligenceMin/intelligenceMax fields (1-10 scale), filtering ensures users at low intelligence levels get simple Bible verses while users at high intelligence levels get complex theological quotes from church fathers, mystics, and philosophers
- **Quote Collection**: Expanded beyond Bible verses to include Augustine, Bonhoeffer, Athanasius, Kierkegaard, Descartes, Tillich, Sartre, C.S. Lewis, T.S. Eliot, G.K. Chesterton, Thomas Merton, Julian of Norwich, von Balthasar, Anselm, and others
- **Data Isolation**: Goal deletion properly scoped to session user (uses both id AND userId in WHERE clause)
- **Session Persistence**: Data persists in database per browser session (1 week expiry)

## Environment Variables
- `DATABASE_URL`: PostgreSQL connection string
- `SESSION_SECRET`: Secret for session encryption (REQUIRED - app fails fast if missing)
- `NODE_ENV`: Environment mode (production enables HTTPS-only cookies)
- `OPENAI_API_KEY`: OpenAI API key (primary AI provider)
- `ANTHROPIC_API_KEY`: Anthropic API key (backup/fallback if OpenAI fails)
- `AZURE_SPEECH_KEY`: Azure Speech Service subscription key (REQUIRED for TTS narration)
- `AZURE_SPEECH_REGION`: Azure service region (e.g., "eastus", "westus2") (REQUIRED for TTS narration)

## Deployment (Render)
- **Build Output**: Vite builds frontend to `dist/public` (configured in protected vite.config.ts)
- **Production Server**: Custom logic in `server/index.ts` serves from `dist/public` in production mode
- **Build Command**: `npm run build` (builds both frontend to dist/public and backend to dist/index.js)
- **Start Command**: `npm run start` (runs NODE_ENV=production node dist/index.js)
- **Static Files**: Server automatically detects and serves from `dist/public` with fallback to `public` if needed
- **No Additional Steps Required**: The server configuration handles the path resolution automatically
