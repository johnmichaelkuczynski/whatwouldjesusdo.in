# WhatWouldJesusDo (WWJD) - AI Spiritual Guidance App

## Overview
WhatWouldJesusDo (WWJD) is an AI-powered spiritual guidance application providing compassionate, personalized wisdom from a Jesus-like AI companion. The application aims to offer instant access to spiritual guidance without requiring user login. It features streaming AI responses, text-to-speech narration, customizable AI personas, automatic Bible verse integration, and a unique "Talk with X" feature allowing conversations with major religious and philosophical figures. The project's ambition is to create a widely accessible, user-friendly platform for spiritual reflection and guidance, designed with a sacred aesthetic and prominently displayed controls.

## User Preferences
- **Interaction Style**: I want all controls to be prominently visible on the main page for easy access, specifically in the left sidebar.
- **Workflow**: I prefer direct access without any login requirements.
- **AI Behavior**: I want the AI to dynamically adapt its responses based on my persona settings and spiritual goals. When "Focus on Goals" is enabled, the AI should center conversations on goal progress and ask about how I am advancing toward my spiritual goals. I also want the AI to include authentic quotes from the figures I'm conversing with, attributed to their original source.
- **Communication Style**: I prefer that responses are streamed word-by-word. I also want the option for AI responses to be automatically read aloud using text-to-speech.
- **Design Preferences**: I prefer a sacred design aesthetic with customizable biblical scene backgrounds.

## System Architecture
The application features a 3-column layout with no authentication required, allowing direct access to the chat interface.

### UI/UX Decisions
- **Layout**: A 3-column layout is used: a far-left column for religious figures (160px, 2-column grid), a middle sidebar for persona settings and goals, and a right area for the main chat.
- **Accessibility**: No login required; the app is publicly accessible. All persona settings and goals are directly visible in the left sidebar.
- **Visuals**: Features a prominent, animated Jesus icon in the header that spins during AI response generation. Customizable sacred backgrounds (9 options) and a sacred minimalistic design with elegant typography (Cormoant Garamond, Crimson Text, Inter). Dark mode is supported.
- **"Talk with X" Feature**: The far-left column displays clickable religious figures. Clicking a figure opens a dialog for personalized conversations, each with a unique voice, viewpoint, and spinning icon during response generation.

### Technical Implementations
- **Frontend**: Built with React, TypeScript, Wouter, TanStack Query, Shadcn UI, and Tailwind CSS.
- **Backend**: Utilizes Express.js with Node.js and Drizzle ORM.
- **AI Interaction**: Dynamic system prompts are generated based on user persona settings, goals, and the "Focus on Goals" toggle. Conversation history is sent to the AI to maintain context. Bible verse matching is performed via keyword analysis from a curated KJV collection. Intelligence-aware quotes are filtered based on the AI's intelligence level setting (1-10 scale). Response length is precisely controlled (1-200 lines) via server-side line counting.
- **Streaming**: Server-Sent Events (SSE) are used for real-time word-by-word AI response streaming.
- **Text-to-Speech**: Integrated with Azure Speech Service, providing high-quality neural voices with gender matching and stop controls.
- **Persona Customization**: 9 adjustable settings: Spiritual Voice Type (Normal, Gentle, Tough Love, Scholar, Therapist, Plainspoken, African American Church), Intelligence Level (1-10 slider), Emotional Tone (1-10 slider), Voice Gender, Formality, Background Scene, Response Length, Focus on Goals toggle, and Narrate Responses toggle.
- **Guest User Management**: Session-based storage using Express sessions with auto-generated guest user IDs (e.g., `guest_{timestamp}_{random}`) to maintain state without authentication. Data persists for a week per browser session.

### Feature Specifications
- **AI Streaming Responses**: Word-by-word text generation for dynamic responses.
- **Bible Verse Integration**: Every AI response includes a relevant KJV scripture.
- **Goal-Focused Mode**: AI can center conversations on user's spiritual goals, asking about progress and providing tailored guidance.
- **Goal Tracking**: Users can set, track, and manage spiritual goals.
- **Conversation Persistence**: All chats and settings are saved to the database per browser session.
- **Authentic Quote System**: Each figure's response includes an authentic, attributed quote from their actual writings.

## External Dependencies
- **AI Providers**:
  - OpenAI GPT-4o (primary)
  - Anthropic Claude Sonnet 3.5 (backup/fallback)
- **Database**:
  - PostgreSQL (Neon)
- **Text-to-Speech**:
  - Azure Speech Service (Microsoft Cognitive Services)