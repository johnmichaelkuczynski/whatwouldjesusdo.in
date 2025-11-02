import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { ChatMessage } from "@/components/chat-message";
import { ChatInput } from "@/components/chat-input";
import { ThemeToggle } from "@/components/theme-toggle";
import { FigureChat } from "@/components/figure-chat";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Plus, X, Sparkles, Target, Volume2 } from "lucide-react";
import type { Message, PersonaSettings, Goal, Figure } from "@shared/schema";
import divineSkyBg from "@assets/generated_images/Sacred_heavenly_clouds_background_b172313d.png";
import jesusBg from "@assets/generated_images/Jesus_Christ_peaceful_portrait_63f86e0c.png";
import jesusApostlesBg from "@assets/generated_images/Jesus_with_twelve_apostles_df45e2aa.png";
import jesusCrossBg from "@assets/generated_images/Jesus_Christ_on_cross_7764b716.png";
import jesusMaryBg from "@assets/generated_images/Jesus_with_Mary_Magdalene_d79bfbc6.png";
import babyJesusBg from "@assets/generated_images/Baby_Jesus_nativity_scene_3e16d4cc.png";
import jesusLeperBg from "@assets/generated_images/Jesus_healing_leper_scene_a1750813.png";
import jesusWomanBg from "@assets/generated_images/Jesus_protecting_woman_scene_1bba4281.png";
import jesusTempleBg from "@assets/generated_images/Jesus_temple_money_changers_e14522fe.png";
import smilingJesusIcon from "@assets/generated_images/Smiling_Jesus_Icon_0d6449a6.png";

const BACKGROUND_IMAGES = {
  divine_sky: { url: divineSkyBg, label: "Divine Sky" },
  jesus: { url: jesusBg, label: "Jesus" },
  jesus_apostles: { url: jesusApostlesBg, label: "Jesus with Apostles" },
  jesus_cross: { url: jesusCrossBg, label: "Jesus on Cross" },
  jesus_mary: { url: jesusMaryBg, label: "Jesus with Mary Magdalene" },
  baby_jesus: { url: babyJesusBg, label: "Baby Jesus" },
  jesus_leper: { url: jesusLeperBg, label: "Jesus Healing Leper" },
  jesus_woman: { url: jesusWomanBg, label: "Jesus Protecting Woman" },
  jesus_temple: { url: jesusTempleBg, label: "Jesus in Temple" },
};

const DEFAULT_PERSONA_SETTINGS: Partial<PersonaSettings> = {
  voiceType: "normal",
  intelligenceLevel: 5,
  emotionalTone: 7,
  voiceGender: "masculine",
  formality: "casual",
  responseLength: 3,
  focusOnGoals: 0,
  enableNarration: 0,
  backgroundImage: "divine_sky",
};

export default function Chat() {
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [streamingMessage, setStreamingMessage] = useState<string>("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [responseLengthInput, setResponseLengthInput] = useState<string>("");
  const [selectedFigure, setSelectedFigure] = useState<Figure | null>(null);
  const [figureDialogOpen, setFigureDialogOpen] = useState(false);

  const { data: fetchedSettings, isLoading: settingsLoading } = useQuery<PersonaSettings>({
    queryKey: ["/api/persona-settings"],
  });

  const { data: figures = [], isLoading: figuresLoading } = useQuery<Figure[]>({
    queryKey: ["/api/figures"],
  });
  
  const personaSettings = fetchedSettings || DEFAULT_PERSONA_SETTINGS as PersonaSettings;

  // Initialize response length input when settings load
  useEffect(() => {
    if (personaSettings.responseLength && responseLengthInput === "") {
      setResponseLengthInput(String(personaSettings.responseLength));
    }
  }, [personaSettings.responseLength]);

  const { data: goals = [], isLoading: goalsLoading } = useQuery<Goal[]>({
    queryKey: ["/api/goals"],
  });

  const { data: messages = [], isLoading: messagesLoading } = useQuery<Message[]>({
    queryKey: ["/api/messages"],
  });

  const updatePersonaMutation = useMutation({
    mutationFn: async (settings: Partial<PersonaSettings>) => {
      return apiRequest("POST", "/api/persona-settings", settings);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/persona-settings"] });
    },
  });

  const addGoalMutation = useMutation({
    mutationFn: async (text: string) => {
      return apiRequest("POST", "/api/goals", { text });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
      setGoalInput("");
      toast({
        title: "Goal added",
        description: "Your spiritual goal has been saved",
      });
    },
  });

  const deleteGoalMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/goals/${id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
    },
  });

  // Audio player reference for Azure TTS
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Text-to-speech narration function using Azure
  const narrateText = async (text: string) => {
    if (!personaSettings?.enableNarration) return;
    
    try {
      // Clean text - remove Bible verse formatting for better narration
      const cleanText = text.replace(/\*\*[^*]+\*\*/g, '').trim();
      
      // Stop any ongoing speech
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      
      setIsSpeaking(true);
      
      // Call Azure TTS endpoint
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: cleanText,
          voiceGender: personaSettings.voiceGender,
        }),
      });
      
      if (!response.ok) {
        throw new Error('TTS failed');
      }
      
      // Get audio blob
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      audioUrlRef.current = audioUrl;
      
      // Play audio
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      
      audio.onended = () => {
        setIsSpeaking(false);
        if (audioUrlRef.current) {
          URL.revokeObjectURL(audioUrlRef.current);
          audioUrlRef.current = null;
        }
        audioRef.current = null;
      };
      
      audio.onerror = () => {
        setIsSpeaking(false);
        if (audioUrlRef.current) {
          URL.revokeObjectURL(audioUrlRef.current);
          audioUrlRef.current = null;
        }
        audioRef.current = null;
        toast({
          title: "Narration Error",
          description: "Failed to play audio narration.",
          variant: "destructive",
        });
      };
      
      await audio.play();
      
    } catch (error) {
      console.error('TTS error:', error);
      setIsSpeaking(false);
      toast({
        title: "Text-to-Speech Error",
        description: "Failed to generate audio narration. Please check your Azure configuration.",
        variant: "destructive",
      });
    }
  };

  // Stop narration function
  const stopNarration = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setIsSpeaking(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, []);

  const handleSendMessage = async (content: string) => {
    setIsStreaming(true);
    setStreamingMessage("");

    try {
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: content }),
      });

      if (!response.ok) {
        throw new Error("Failed to send message");
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        let accumulatedText = "";
        let buffer = "";
        
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          // Decode without streaming flag to get complete chunks
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          
          // Keep the last incomplete line in the buffer
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") {
                setIsStreaming(false);
                // Narrate the completed message if enabled
                if (accumulatedText && personaSettings?.enableNarration === 1) {
                  narrateText(accumulatedText);
                }
                setStreamingMessage("");
                queryClient.invalidateQueries({ queryKey: ["/api/messages"] });
                break;
              }
              try {
                const parsed = JSON.parse(data);
                if (parsed.content) {
                  accumulatedText += parsed.content;
                  setStreamingMessage(accumulatedText);
                }
              } catch (e) {
                console.error("Parse error:", e);
              }
            }
          }
        }
      }
    } catch (error) {
      console.error("Error sending message:", error);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      });
      setIsStreaming(false);
      setStreamingMessage("");
    }
  };


  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingMessage]);

  if (settingsLoading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col lg:flex-row">
      {/* Far Left Column: Religious Figures - ALWAYS VISIBLE */}
      <aside className="w-40 border-r flex-shrink-0 overflow-y-auto bg-card hidden lg:block">
        <div className="p-2 border-b sticky top-0 bg-card z-10">
          <div className="text-xs font-semibold text-center text-muted-foreground">
            Talk with
          </div>
        </div>
        <div className="p-2">
          {figuresLoading ? (
            <div className="text-xs text-muted-foreground text-center">Loading...</div>
          ) : figures.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center">No figures</div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {figures.map((figure) => (
                <button
                  key={figure.id}
                  onClick={() => {
                    setSelectedFigure(figure);
                    setFigureDialogOpen(true);
                  }}
                  className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-primary/10 transition-colors group"
                  title={`${figure.name} - ${figure.title}`}
                  data-testid={`button-talk-${figure.id}`}
                >
                  {figure.icon.startsWith('/') || figure.icon.startsWith('http') ? (
                    <img 
                      src={figure.icon} 
                      alt={figure.name}
                      className="w-10 h-10 rounded-full object-cover border border-border"
                    />
                  ) : (
                    <span className="text-2xl">{figure.icon}</span>
                  )}
                  <span className="text-[10px] leading-tight text-center font-medium group-hover:text-primary">
                    {figure.name.split(' ').slice(-1)[0]}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Middle Sidebar: Persona Controls & Goals */}
      <aside className="lg:w-80 xl:w-96 border-r flex-shrink-0 overflow-y-auto bg-card">
        <div className="p-4 border-b flex items-center justify-between sticky top-0 bg-card z-10">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="font-semibold">Settings</h2>
          </div>
          <ThemeToggle />
        </div>

        <div className="p-4 space-y-4">
          {/* Persona Controls */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Persona Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="voice-type" className="text-sm font-medium">
                  Voice Type
                </Label>
                <Select
                  value={personaSettings.voiceType}
                  onValueChange={(value: any) =>
                    updatePersonaMutation.mutate({ voiceType: value })
                  }
                >
                  <SelectTrigger id="voice-type" data-testid="select-voice-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="gentle">Gentle & Compassionate</SelectItem>
                    <SelectItem value="tough_love">Tough Love</SelectItem>
                    <SelectItem value="scholar">Scholar & Teacher</SelectItem>
                    <SelectItem value="therapist">Therapist</SelectItem>
                    <SelectItem value="plainspoken">Plainspoken Friend</SelectItem>
                    <SelectItem value="african_american">African American Church</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center justify-between">
                  <span>Intelligence Level</span>
                  <Badge variant="secondary" className="text-xs">
                    {personaSettings.intelligenceLevel}
                  </Badge>
                </Label>
                <Slider
                  value={[personaSettings.intelligenceLevel]}
                  onValueChange={([value]) =>
                    updatePersonaMutation.mutate({ intelligenceLevel: value })
                  }
                  min={1}
                  max={10}
                  step={1}
                  data-testid="slider-intelligence"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Simple</span>
                  <span>Theological</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center justify-between">
                  <span>Emotional Tone</span>
                  <Badge variant="secondary" className="text-xs">
                    {personaSettings.emotionalTone}
                  </Badge>
                </Label>
                <Slider
                  value={[personaSettings.emotionalTone]}
                  onValueChange={([value]) =>
                    updatePersonaMutation.mutate({ emotionalTone: value })
                  }
                  min={1}
                  max={10}
                  step={1}
                  data-testid="slider-emotional"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Logical</span>
                  <span>Pastoral</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="gender" className="text-sm font-medium">
                  Voice Gender
                </Label>
                <Select
                  value={personaSettings.voiceGender}
                  onValueChange={(value: any) =>
                    updatePersonaMutation.mutate({ voiceGender: value })
                  }
                >
                  <SelectTrigger id="gender" data-testid="select-gender">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="masculine">Masculine</SelectItem>
                    <SelectItem value="feminine">Feminine</SelectItem>
                    <SelectItem value="neutral">Neutral</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="formality" className="text-sm font-medium">
                  Formality
                </Label>
                <Select
                  value={personaSettings.formality}
                  onValueChange={(value: any) =>
                    updatePersonaMutation.mutate({ formality: value })
                  }
                >
                  <SelectTrigger id="formality" data-testid="select-formality">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="casual">Casual</SelectItem>
                    <SelectItem value="neutral">Neutral</SelectItem>
                    <SelectItem value="biblical">Biblical (King James)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="background" className="text-sm font-medium">
                  Background Scene
                </Label>
                <Select
                  value={personaSettings.backgroundImage}
                  onValueChange={(value: any) =>
                    updatePersonaMutation.mutate({ backgroundImage: value })
                  }
                >
                  <SelectTrigger id="background" data-testid="select-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="divine_sky">Divine Sky</SelectItem>
                    <SelectItem value="jesus">Jesus</SelectItem>
                    <SelectItem value="jesus_apostles">Jesus with Apostles</SelectItem>
                    <SelectItem value="jesus_cross">Jesus on Cross</SelectItem>
                    <SelectItem value="jesus_mary">Jesus with Mary Magdalene</SelectItem>
                    <SelectItem value="baby_jesus">Baby Jesus</SelectItem>
                    <SelectItem value="jesus_leper">Jesus Healing Leper</SelectItem>
                    <SelectItem value="jesus_woman">Jesus Protecting Woman</SelectItem>
                    <SelectItem value="jesus_temple">Jesus in Temple</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="response-length" className="text-sm font-medium">
                  Response Length (1-200 lines)
                </Label>
                <Input
                  id="response-length"
                  type="number"
                  min={1}
                  max={200}
                  value={responseLengthInput}
                  onChange={(e) => setResponseLengthInput(e.target.value)}
                  onBlur={() => {
                    const value = parseInt(responseLengthInput);
                    if (!isNaN(value) && value >= 1 && value <= 200) {
                      updatePersonaMutation.mutate({ responseLength: value });
                    } else {
                      // Reset to current setting if invalid
                      setResponseLengthInput(String(personaSettings.responseLength));
                      toast({
                        title: "Invalid length",
                        description: "Please enter a number between 1 and 200",
                        variant: "destructive",
                      });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur(); // Trigger onBlur
                    }
                  }}
                  data-testid="input-response-length"
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  Type any number 1-200, press Enter or click away to save
                </p>
              </div>

              <div className="pt-3 border-t space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-primary" />
                    <div>
                      <Label htmlFor="focus-goals" className="text-sm font-medium cursor-pointer">
                        Focus on My Goals
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Center conversations on goal progress
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="focus-goals"
                    checked={personaSettings.focusOnGoals === 1}
                    onCheckedChange={(checked) =>
                      updatePersonaMutation.mutate({ focusOnGoals: checked ? 1 : 0 })
                    }
                    data-testid="switch-focus-goals"
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-primary" />
                    <div>
                      <Label htmlFor="enable-narration" className="text-sm font-medium cursor-pointer">
                        Narrate Responses
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Listen to AI responses via Azure text-to-speech
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="enable-narration"
                    checked={personaSettings.enableNarration === 1}
                    onCheckedChange={(checked) =>
                      updatePersonaMutation.mutate({ enableNarration: checked ? 1 : 0 })
                    }
                    data-testid="switch-enable-narration"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Goals Section */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Spiritual Goals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  placeholder="Add a spiritual goal..."
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && goalInput.trim()) {
                      addGoalMutation.mutate(goalInput.trim());
                    }
                  }}
                  data-testid="input-goal"
                />
                <Button
                  size="icon"
                  onClick={() => {
                    if (goalInput.trim()) {
                      addGoalMutation.mutate(goalInput.trim());
                    }
                  }}
                  disabled={!goalInput.trim() || addGoalMutation.isPending}
                  data-testid="button-add-goal"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>

              {goalsLoading ? (
                <div className="text-sm text-muted-foreground">Loading goals...</div>
              ) : goals.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No goals yet. Add your first spiritual goal above.
                </p>
              ) : (
                <div className="space-y-2">
                  {goals.map((goal) => (
                    <div
                      key={goal.id}
                      className="flex items-start gap-2 p-2 rounded-md bg-muted/50"
                      data-testid={`goal-${goal.id}`}
                    >
                      <p className="flex-1 text-sm">{goal.text}</p>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 flex-shrink-0"
                        onClick={() => deleteGoalMutation.mutate(goal.id)}
                        disabled={deleteGoalMutation.isPending}
                        data-testid={`button-delete-goal-${goal.id}`}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main
        className="flex-1 flex flex-col relative"
        style={{
          backgroundImage: `url(${BACKGROUND_IMAGES[personaSettings.backgroundImage as keyof typeof BACKGROUND_IMAGES]?.url || divineSkyBg})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundAttachment: "fixed",
        }}
      >
        <div className="absolute inset-0 bg-background/60 dark:bg-background/70 backdrop-blur-sm" />

        <div className="relative z-10 flex flex-col h-full">
          {/* Header */}
          <header className="border-b bg-background/95 backdrop-blur-md">
            <div className="px-4 py-3 flex items-center justify-between">
              <a
                href="mailto:contact@zhisystems.ai"
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                data-testid="link-contact"
              >
                Contact Us
              </a>
              <div className="flex items-center gap-4 absolute left-1/2 -translate-x-1/2">
                <div className="relative">
                  <img
                    src={smilingJesusIcon}
                    alt="Smiling Jesus"
                    className={`w-16 h-16 rounded-full object-cover shadow-lg border-2 border-primary/20 transition-transform duration-500 ${isStreaming ? 'animate-spin' : ''}`}
                    data-testid="icon-jesus"
                  />
                  {isStreaming && (
                    <div className="absolute -inset-1 rounded-full border-2 border-primary/50 animate-ping" />
                  )}
                </div>
                <h1 className="font-display text-2xl font-light">
                  What Would Jesus Do?
                </h1>
              </div>
              <div className="w-20" />
            </div>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto">
            {messages.length === 0 && !streamingMessage ? (
              <div className="h-full flex items-center justify-center p-8">
                <Card className="max-w-md">
                  <CardContent className="pt-6 text-center space-y-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                      <Sparkles className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold mb-2">
                        Welcome to WWJD
                      </h2>
                      <p className="text-muted-foreground text-sm">
                        Ask any question and receive compassionate spiritual guidance.
                        Your persona settings are customized on the left.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="max-w-4xl mx-auto px-4 py-8">
                {messages.map((message) => (
                  <ChatMessage key={message.id} message={message} />
                ))}
                {streamingMessage && (
                  <ChatMessage
                    message={{
                      id: "streaming",
                      conversationId: "",
                      role: "assistant",
                      content: streamingMessage,
                      verseText: null,
                      verseReference: null,
                      createdAt: new Date(),
                    }}
                    isStreaming={true}
                  />
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Input */}
          <div className="relative">
            {isSpeaking && (
              <div className="px-4 pb-2">
                <Button
                  onClick={stopNarration}
                  variant="outline"
                  size="sm"
                  className="w-full"
                  data-testid="button-stop-narration"
                >
                  <Volume2 className="w-4 h-4 mr-2" />
                  Stop Narration
                </Button>
              </div>
            )}
            <ChatInput onSend={handleSendMessage} disabled={isStreaming} />
          </div>
        </div>
      </main>

      {/* Figure Chat Dialog */}
      <FigureChat 
        figure={selectedFigure} 
        open={figureDialogOpen} 
        onOpenChange={setFigureDialogOpen} 
      />
    </div>
  );
}
