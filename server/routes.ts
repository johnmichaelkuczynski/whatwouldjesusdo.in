import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import session from "express-session";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import { buildSystemPrompt } from "./prompt-builder";
import { findRelevantVerse } from "./bible-verses";
import {
  insertPersonaSettingsSchema,
  insertGoalSchema,
} from "@shared/schema";

// Initialize AI clients
const openai = process.env.OPENAI_API_KEY ? new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
}) : null;

const anthropic = process.env.ANTHROPIC_API_KEY ? new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
}) : null;

// Helper to get or create session ID and guest user
async function getSessionId(req: any): Promise<string> {
  if (!req.session.userId) {
    req.session.userId = `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    // Create guest user in database to satisfy foreign key constraints
    await storage.upsertUser({
      id: req.session.userId,
      email: `${req.session.userId}@guest.local`,
      firstName: "Guest",
      lastName: "User",
      profileImageUrl: null,
    });
  }
  return req.session.userId;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Validate SESSION_SECRET is set
  if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET environment variable is required for secure session management");
  }

  // Setup sessions (but not auth)
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const isProduction = process.env.NODE_ENV === 'production';
  
  app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true,
    cookie: {
      httpOnly: true,
      secure: isProduction, // Require HTTPS in production
      maxAge: sessionTtl,
      sameSite: 'lax', // CSRF protection
    },
  }));

  // Get persona settings
  app.get("/api/persona-settings", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      let settings = await storage.getPersonaSettings(sessionId);
      
      if (!settings) {
        settings = await storage.upsertPersonaSettings(sessionId, {
          voiceType: "normal",
          intelligenceLevel: 5,
          emotionalTone: 7,
          voiceGender: "masculine",
          formality: "casual",
          responseLength: 3,
          focusOnGoals: 0,
        });
      }
      
      res.json(settings);
    } catch (error) {
      console.error("Error getting persona settings:", error);
      res.status(500).json({ error: "Failed to get settings" });
    }
  });

  // Update persona settings
  app.post("/api/persona-settings", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      const validatedSettings = insertPersonaSettingsSchema.parse(req.body);
      const updated = await storage.upsertPersonaSettings(
        sessionId,
        validatedSettings
      );
      res.json(updated);
    } catch (error) {
      console.error("Error updating persona settings:", error);
      res.status(500).json({ error: "Failed to update settings" });
    }
  });

  // Get goals
  app.get("/api/goals", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      const goals = await storage.getGoals(sessionId);
      res.json(goals);
    } catch (error) {
      console.error("Error getting goals:", error);
      res.status(500).json({ error: "Failed to get goals" });
    }
  });

  // Create goal
  app.post("/api/goals", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      const validatedGoal = insertGoalSchema.parse(req.body);
      const goal = await storage.createGoal(sessionId, validatedGoal);
      res.json(goal);
    } catch (error) {
      console.error("Error creating goal:", error);
      res.status(500).json({ error: "Failed to create goal" });
    }
  });

  // Delete goal
  app.delete("/api/goals/:id", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      await storage.deleteGoal(req.params.id, sessionId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting goal:", error);
      res.status(500).json({ error: "Failed to delete goal" });
    }
  });

  // Get messages
  app.get("/api/messages", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      let conversation = await storage.getCurrentConversation(sessionId);
      
      if (!conversation) {
        conversation = await storage.createConversation(sessionId, {
          title: "Spiritual Guidance",
        });
      }
      
      const messages = await storage.getMessages(conversation.id);
      res.json(messages);
    } catch (error) {
      console.error("Error getting messages:", error);
      res.status(500).json({ error: "Failed to get messages" });
    }
  });

  // Streaming chat endpoint
  app.post("/api/chat/stream", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      const { message } = req.body;

      if (!message || typeof message !== "string") {
        res.status(400).json({ error: "Message is required" });
        return;
      }

      // Get conversation
      let conversation = await storage.getCurrentConversation(sessionId);
      if (!conversation) {
        conversation = await storage.createConversation(sessionId, {
          title: "Spiritual Guidance",
        });
      }

      // Get ALL previous messages BEFORE saving new one (to build conversation history)
      const previousMessages = await storage.getMessages(conversation.id);

      // Save user message
      await storage.createMessage({
        conversationId: conversation.id,
        role: "user",
        content: message,
        verseText: null,
        verseReference: null,
      });

      // Get persona settings and goals
      let settings = await storage.getPersonaSettings(sessionId);
      const goals = await storage.getGoals(sessionId);

      // Create default settings if they don't exist
      if (!settings) {
        settings = await storage.upsertPersonaSettings(sessionId, {
          voiceType: "normal",
          intelligenceLevel: 5,
          emotionalTone: 7,
          voiceGender: "masculine",
          formality: "casual",
          responseLength: 3,
          focusOnGoals: 0,
          enableNarration: 0,
        });
      }

      // Build system prompt
      const systemPrompt = buildSystemPrompt(settings, goals);

      // Build conversation history for AI context
      const conversationHistory: Array<{ role: "user" | "assistant"; content: string }> = [];
      for (const msg of previousMessages) {
        if (msg.role === "user" || msg.role === "assistant") {
          conversationHistory.push({
            role: msg.role,
            content: msg.content,
          });
        }
      }
      
      // Add the current user message
      conversationHistory.push({
        role: "user",
        content: message,
      });

      // Setup SSE headers - disable ALL buffering
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no"); // Disable nginx buffering
      
      // Disable socket timeout and flush headers immediately
      if (res.socket) {
        res.socket.setTimeout(0);
      }
      res.flushHeaders(); // CRITICAL: Send headers immediately to enable streaming

      let accumulatedContent = "";
      let verseKeywords = "";
      let lineLimitReached = false;
      let streamedLength = 0;

      // Calculate max_tokens dynamically based on lines (1-200)
      // Each line ~= 15-20 tokens on average
      const linesRequested = settings.responseLength as number;
      const tokensPerLine = 20;
      const maxTokens = Math.min(linesRequested * tokensPerLine, 4000);
      
      // Helper to count lines in text
      const countLines = (text: string): number => {
        if (!text) return 0;
        return text.split('\n').length;
      };

      // Try OpenAI first, fallback to Anthropic
      let useAnthropic = false;
      
      if (!openai && !anthropic) {
        res.status(500).json({ 
          error: "No AI provider configured. Please add OPENAI_API_KEY or ANTHROPIC_API_KEY." 
        });
        return;
      }

      try {
        if (openai) {
          // Stream from OpenAI with FULL conversation history
          const stream = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
              { role: "system", content: systemPrompt },
              ...conversationHistory,
            ],
            stream: true,
            temperature: 0.9,
            max_tokens: maxTokens,
          });

          for await (const chunk of stream) {
            if (lineLimitReached) break;
            
            const content = chunk.choices[0]?.delta?.content || "";
            if (content) {
              accumulatedContent += content;
              const currentLines = countLines(accumulatedContent);
              
              // Check if this chunk would exceed the line limit
              if (currentLines > linesRequested) {
                lineLimitReached = true;
                // Trim to exactly the requested number of lines
                const lines = accumulatedContent.split('\n');
                const neededLines = lines.slice(0, linesRequested);
                accumulatedContent = neededLines.join('\n');
                
                // Send only the portion not yet streamed
                const partialContent = accumulatedContent.substring(streamedLength);
                if (partialContent) {
                  res.write(`data: ${JSON.stringify({ content: partialContent })}\n\n`);
                  // @ts-ignore - Force flush to send immediately
                  if (res.socket) res.socket.uncork();
                  streamedLength = accumulatedContent.length;
                }
                break;
              }
              
              // Check if we've hit the verse marker
              if (accumulatedContent.includes("---VERSE---")) {
                const parts = accumulatedContent.split("---VERSE---");
                const actualContent = parts[0].trim();
                verseKeywords = parts[1]?.trim() || "";
                
                // Send the remaining content without the marker
                if (content && !content.includes("---VERSE---")) {
                  res.write(`data: ${JSON.stringify({ content })}\n\n`);
                  // @ts-ignore - Force flush to send immediately
                  if (res.socket) res.socket.uncork();
                  streamedLength += content.length;
                }
              } else {
                res.write(`data: ${JSON.stringify({ content })}\n\n`);
                // @ts-ignore - Force flush to send immediately  
                if (res.socket) res.socket.uncork();
                streamedLength += content.length;
              }
            }
          }
        } else {
          useAnthropic = true;
        }
      } catch (openaiError) {
        console.error("OpenAI error, trying Anthropic fallback:", openaiError);
        useAnthropic = true;
        accumulatedContent = "";
        streamedLength = 0;
      }

      // Fallback to Anthropic if OpenAI failed or unavailable
      if (useAnthropic && anthropic) {
        // Anthropic needs conversation history in a specific format
        const anthropicMessages: Array<{ role: "user" | "assistant"; content: string }> = [];
        
        // If no history, include system prompt in first message
        if (conversationHistory.length === 1) {
          anthropicMessages.push({
            role: "user",
            content: `${systemPrompt}\n\nUser question: ${conversationHistory[0].content}`,
          });
        } else {
          // Add system prompt to first user message
          anthropicMessages.push({
            role: conversationHistory[0].role,
            content: conversationHistory[0].role === "user" 
              ? `${systemPrompt}\n\nUser question: ${conversationHistory[0].content}`
              : conversationHistory[0].content,
          });
          
          // Add rest of conversation history
          for (let i = 1; i < conversationHistory.length; i++) {
            anthropicMessages.push(conversationHistory[i]);
          }
        }
        
        const stream = await anthropic.messages.stream({
          model: "claude-3-5-sonnet-20241022",
          max_tokens: maxTokens,
          temperature: 0.9,
          messages: anthropicMessages,
        });

        for await (const chunk of stream) {
          if (lineLimitReached) break;
          
          if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
            const content = chunk.delta.text;
            if (content) {
              accumulatedContent += content;
              const currentLines = countLines(accumulatedContent);
              
              // Check if this chunk would exceed the line limit
              if (currentLines > linesRequested) {
                lineLimitReached = true;
                // Trim to exactly the requested number of lines
                const lines = accumulatedContent.split('\n');
                const neededLines = lines.slice(0, linesRequested);
                accumulatedContent = neededLines.join('\n');
                
                // Send only the portion not yet streamed
                const partialContent = accumulatedContent.substring(streamedLength);
                if (partialContent) {
                  res.write(`data: ${JSON.stringify({ content: partialContent })}\n\n`);
                  // @ts-ignore - Force flush to send immediately
                  if (res.socket) res.socket.uncork();
                  streamedLength = accumulatedContent.length;
                }
                break;
              }
              
              // Check if we've hit the verse marker
              if (accumulatedContent.includes("---VERSE---")) {
                const parts = accumulatedContent.split("---VERSE---");
                const actualContent = parts[0].trim();
                verseKeywords = parts[1]?.trim() || "";
                
                // Send the remaining content without the marker
                if (content && !content.includes("---VERSE---")) {
                  res.write(`data: ${JSON.stringify({ content })}\n\n`);
                  // @ts-ignore - Force flush to send immediately
                  if (res.socket) res.socket.uncork();
                  streamedLength += content.length;
                }
              } else {
                res.write(`data: ${JSON.stringify({ content })}\n\n`);
                // @ts-ignore - Force flush to send immediately
                if (res.socket) res.socket.uncork();
                streamedLength += content.length;
              }
            }
          }
        }
      } else if (useAnthropic && !anthropic) {
        res.write(
          `data: ${JSON.stringify({ error: "OpenAI failed and no Anthropic backup configured" })}\n\n`
        );
        res.end();
        return;
      }

      // Remove verse marker from accumulated content
      const finalContent = accumulatedContent.split("---VERSE---")[0].trim();

      // Find relevant Bible verse or quote (may be null if not relevant)
      // Pass intelligence level to get appropriate quote complexity
      const verse = findRelevantVerse(message, finalContent + " " + verseKeywords, settings.intelligenceLevel);

      // Save assistant message with verse (if found)
      await storage.createMessage({
        conversationId: conversation.id,
        role: "assistant",
        content: finalContent,
        verseText: verse?.text || null,
        verseReference: verse?.reference || null,
      });

      // Send completion signal
      res.write(`data: [DONE]\n\n`);
      res.end();
    } catch (error) {
      console.error("Error in chat stream:", error);
      res.write(
        `data: ${JSON.stringify({ error: "Failed to generate response" })}\n\n`
      );
      res.end();
    }
  });

  // Azure TTS endpoint
  app.post("/api/tts", async (req: any, res) => {
    try {
      const { text, voiceGender } = req.body;

      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: "Text is required" });
      }

      // Validate Azure credentials
      if (!process.env.AZURE_SPEECH_KEY || !process.env.AZURE_SPEECH_REGION) {
        return res.status(500).json({ error: "Azure Speech Service not configured" });
      }

      // Configure Azure Speech SDK
      const speechConfig = sdk.SpeechConfig.fromSubscription(
        process.env.AZURE_SPEECH_KEY,
        process.env.AZURE_SPEECH_REGION
      );

      // Select voice based on gender preference
      const voiceMap: Record<string, string> = {
        masculine: "en-US-GuyNeural",
        feminine: "en-US-JennyNeural",
        neutral: "en-US-AriaNeural",
      };
      
      speechConfig.speechSynthesisVoiceName = voiceMap[voiceGender] || "en-US-GuyNeural";

      // Create synthesizer to generate audio data in memory
      const synthesizer = new sdk.SpeechSynthesizer(speechConfig, null as any);

      // Synthesize speech
      synthesizer.speakTextAsync(
        text,
        (result) => {
          if (result.reason === sdk.ResultReason.SynthesizingAudioCompleted) {
            // Send audio data as binary
            res.setHeader('Content-Type', 'audio/wav');
            res.setHeader('Content-Length', result.audioData.byteLength);
            res.send(Buffer.from(result.audioData));
          } else {
            console.error("TTS synthesis failed:", result.errorDetails);
            res.status(500).json({ error: "Speech synthesis failed" });
          }
          synthesizer.close();
        },
        (error) => {
          console.error("TTS error:", error);
          res.status(500).json({ error: "Speech synthesis error" });
          synthesizer.close();
        }
      );
    } catch (error) {
      console.error("Error in TTS endpoint:", error);
      res.status(500).json({ error: "Failed to generate speech" });
    }
  });

  // Get all figures
  app.get("/api/figures", async (req: any, res) => {
    try {
      const figures = await storage.getAllFigures();
      res.json(figures);
    } catch (error) {
      console.error("Error getting figures:", error);
      res.status(500).json({ error: "Failed to get figures" });
    }
  });

  // Get specific figure
  app.get("/api/figures/:figureId", async (req: any, res) => {
    try {
      const figure = await storage.getFigure(req.params.figureId);
      if (!figure) {
        return res.status(404).json({ error: "Figure not found" });
      }
      res.json(figure);
    } catch (error) {
      console.error("Error getting figure:", error);
      res.status(500).json({ error: "Failed to get figure" });
    }
  });

  // Get messages for a figure conversation
  app.get("/api/figures/:figureId/messages", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      const figureId = req.params.figureId;
      
      // Get or create conversation
      let conversation = await storage.getFigureConversation(sessionId, figureId);
      if (!conversation) {
        conversation = await storage.createFigureConversation(sessionId, { figureId });
      }
      
      const messages = await storage.getFigureMessages(conversation.id);
      res.json(messages);
    } catch (error) {
      console.error("Error getting figure messages:", error);
      res.status(500).json({ error: "Failed to get messages" });
    }
  });

  // Delete all messages for a figure conversation (clear chat history)
  app.delete("/api/figures/:figureId/messages", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      const figureId = req.params.figureId;
      
      // Get conversation
      const conversation = await storage.getFigureConversation(sessionId, figureId);
      if (!conversation) {
        return res.status(404).json({ error: "No conversation found" });
      }
      
      // Delete all messages for this conversation
      await storage.deleteFigureMessages(conversation.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting figure messages:", error);
      res.status(500).json({ error: "Failed to delete messages" });
    }
  });

  // Chat with a specific figure (SSE streaming)
  app.post("/api/figures/:figureId/chat", async (req: any, res) => {
    try {
      const sessionId = await getSessionId(req);
      const figureId = req.params.figureId;
      const { message } = req.body;

      if (!message || typeof message !== "string") {
        return res.status(400).json({ error: "Message is required" });
      }

      // Get the figure
      const figure = await storage.getFigure(figureId);
      if (!figure) {
        return res.status(404).json({ error: "Figure not found" });
      }

      // Get or create conversation
      let conversation = await storage.getFigureConversation(sessionId, figureId);
      if (!conversation) {
        conversation = await storage.createFigureConversation(sessionId, { figureId });
      }

      // Save user message
      await storage.createFigureMessage({
        conversationId: conversation.id,
        role: "user",
        content: message,
      });

      // Get conversation history
      const history = await storage.getFigureMessages(conversation.id);

      // Setup SSE
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      let fullResponse = "";

      try {
        if (openai) {
          // Build messages for OpenAI
          const messages: any[] = [
            { role: "system", content: figure.systemPrompt },
            ...history.map(msg => ({
              role: msg.role,
              content: msg.content,
            })),
          ];

          const stream = await openai.chat.completions.create({
            model: "gpt-4o",
            messages,
            stream: true,
            temperature: 0.7,
          });

          for await (const chunk of stream) {
            const content = chunk.choices[0]?.delta?.content || "";
            if (content) {
              fullResponse += content;
              res.write(`data: ${JSON.stringify({ content })}\n\n`);
            }
          }
        } else if (anthropic) {
          // Fallback to Anthropic
          const formattedMessages = history.map(msg => ({
            role: (msg.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
            content: msg.content,
          }));

          const stream = await anthropic.messages.stream({
            model: "claude-3-5-sonnet-20241022",
            max_tokens: 8000,
            system: figure.systemPrompt,
            messages: formattedMessages,
          });

          for await (const chunk of stream) {
            if (chunk.type === "content_block_delta" && chunk.delta.type === "text_delta") {
              const content = chunk.delta.text;
              fullResponse += content;
              res.write(`data: ${JSON.stringify({ content })}\n\n`);
            }
          }
        } else {
          throw new Error("No AI provider configured");
        }

        // Save assistant message
        await storage.createFigureMessage({
          conversationId: conversation.id,
          role: "assistant",
          content: fullResponse,
        });

        res.write("data: [DONE]\n\n");
        res.end();
      } catch (streamError) {
        console.error("Error during streaming:", streamError);
        res.write(`data: ${JSON.stringify({ error: "Streaming error" })}\n\n`);
        res.end();
      }
    } catch (error) {
      console.error("Error in figure chat:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to process message" });
      }
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
