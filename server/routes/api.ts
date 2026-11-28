import { Router } from 'express';
import { ai, hasApiKey } from '../gemini.js';
import { Type, ThinkingLevel } from '@google/genai';

export const apiRouter = Router();

// Health check
apiRouter.get('/health', (req, res) => {
  res.json({
    ok: true,
    hasApiKey: hasApiKey,
    models: {
      tutor: ['gemini-3.1-flash-lite', 'gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon'],
      tts: ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'],
      transcribe: 'gemini-3.5-transcribe',
      embeddings: 'gemini-embedding-2',
    },
  });
});

// Middleware to check API key
const requireApiKey = (req: any, res: any, next: any) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server. Please add your API key in the Secrets panel.',
    });
  }
  next();
};

// 1. Embeddings endpoint for RAG
apiRouter.post('/embed', requireApiKey, async (req, res) => {
  try {
    const { texts } = req.body;
    if (!Array.isArray(texts) || texts.length === 0) {
      return res.status(400).json({ error: 'texts must be a non-empty array of strings' });
    }

    // Process in batches if necessary
    const embeddings: number[][] = [];
    for (const text of texts.slice(0, 50)) { // limit 50 chunks per call
      try {
        const response = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: text,
        });
        const vals = response.embeddings?.[0]?.values || (response as any).embedding?.values;
        if (Array.isArray(vals)) {
          embeddings.push(vals);
        } else {
          embeddings.push([]);
        }
      } catch (err) {
        console.warn('Embedding single chunk failed:', err);
        embeddings.push([]);
      }
    }

    res.json({ embeddings });
  } catch (err: any) {
    console.error('Embed API error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate embeddings' });
  }
});

// 2. Summarize Document
apiRouter.post('/summarize', requireApiKey, async (req, res) => {
  try {
    const { documentText, title, summaryType = 'full', detailLevel = 'medium' } = req.body;
    if (!documentText) {
      return res.status(400).json({ error: 'documentText is required' });
    }

    const prompt = `You are an expert educational summarizer.
Document Title: "${title || 'Educational Document'}"
Summary Type: ${summaryType} (full, executive, revision_notes, definitions, formulas)
Detail Level: ${detailLevel}

Document Content:
"""
${documentText.slice(0, 45000)}
"""

Please provide a structured educational summary in the following JSON format:
{
  "title": "Comprehensive Summary Title",
  "overview": "Clear 2-3 paragraph synthesis of the material",
  "keyTakeaways": ["Key takeaway point 1", "Key takeaway point 2", "Key takeaway point 3"],
  "sections": [
    {
      "heading": "Section Heading",
      "summary": "Detailed explanation of this section",
      "coreConcepts": ["Concept A", "Concept B"]
    }
  ],
  "definitions": [
    { "term": "Technical Term", "definition": "Clear concise definition" }
  ],
  "formulasOrRules": [
    { "name": "Formula or Rule Name", "description": "How it works and when to apply it" }
  ],
  "revisionQuestions": [
    { "question": "Self-check question?", "hint": "Brief answer hint" }
  ]
}
Ensure accurate facts, crisp educational explanations, and clear formatting.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const raw = response.text || '{}';
    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err: any) {
    console.error('Summarize error:', err);
    res.status(500).json({ error: err.message || 'Failed to summarize document' });
  }
});

// 3. Audio Lesson Script Generator
apiRouter.post('/audio-lesson', requireApiKey, async (req, res) => {
  try {
    const { documentText, title, format = 'detailed', level = 'intermediate', hostStyle = 'single' } = req.body;
    if (!documentText) {
      return res.status(400).json({ error: 'documentText is required' });
    }

    const isTwoHost = hostStyle === 'two_host' || format === 'two_host';
    const prompt = `You are a master educational audio producer and instructional designer.
Create a high-impact, engaging spoken audio lesson script based on this educational document.
Document Title: "${title || 'Lecture Material'}"
Lesson Format: ${format} (options: simple_explanation, detailed_lecture, exam_revision, interactive_teaching, two_host, quick_session)
Target Level: ${level} (beginner, intermediate, advanced)
Format Type: ${isTwoHost ? 'Two hosts having an educational dialogue (Host Alex and Co-Host Sam)' : 'Single engaging educator'}

Document Content:
"""
${documentText.slice(0, 45000)}
"""

Format your response in JSON:
{
  "title": "Catchy and Clear Lesson Title",
  "subject": "Main Academic Subject",
  "targetLevel": "${level}",
  "estimatedDurationMinutes": 6,
  "intro": "Warm welcome, context setting, learning objectives",
  "chapters": [
    {
      "chapterNumber": 1,
      "title": "Chapter Title",
      "keyConcept": "Primary concept explained",
      "speaker": "${isTwoHost ? 'Alex' : 'Educator'}",
      "dialogue": [
        {
          "speaker": "${isTwoHost ? 'Alex' : 'Educator'}",
          "text": "Spoken text written specifically for natural audio listening with clear analogies."
        }${isTwoHost ? `,
        {
          "speaker": "Sam",
          "text": "Curious question or clarifying analogy."
        }` : ''}
      ],
      "fullNarrative": "Complete spoken text for this entire chapter ready for text-to-speech narration."
    }
  ],
  "recap": "Concise bullet-point recap of the lesson",
  "actionExercise": "One quick reflection question or problem for the listener to solve"
}
Make the tone natural, conversational, vivid, and educationally precise.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (err: any) {
    console.error('Audio Lesson error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate audio lesson' });
  }
});

// 4. AI Story Studio
apiRouter.post('/story', requireApiKey, async (req, res) => {
  try {
    const { documentText, title, category = 'General', length = 'medium', style = 'adventure', targetAge = 'all_ages', difficulty = 'intermediate', language = 'English' } = req.body;
    if (!documentText) {
      return res.status(400).json({ error: 'documentText is required' });
    }

    const prompt = `You are an award-winning educational storyteller.
Transform the scientific/academic principles in this document into a captivating, factually accurate educational story.
Document Title: "${title || 'Learning Material'}"
Category: ${category}
Story Style: ${style} (e.g. adventure, mystery, sci-fi, historical, fable, day-in-the-life)
Length: ${length} (short, medium, long)
Target Audience: ${targetAge}
Difficulty: ${difficulty}
Language: ${language}

Document Content:
"""
${documentText.slice(0, 45000)}
"""

Return JSON:
{
  "title": "Engaging Story Title",
  "category": "${category}",
  "logline": "One-sentence premise of the story",
  "characters": [
    { "name": "Character Name", "role": "Protagonist / Mentor / etc.", "represents": "Scientific or historical concept represented" }
  ],
  "introduction": "Setting the scene and hook",
  "chapters": [
    {
      "chapterNumber": 1,
      "title": "Chapter Title",
      "content": "Story narrative that weaves the academic facts into plot points without breaking character.",
      "conceptRevealed": "What educational truth is revealed here"
    }
  ],
  "conclusion": "Climax and resolution demonstrating the principles",
  "educationalLessons": [
    "Fact 1 taught through the plot",
    "Fact 2 taught through the plot",
    "Fact 3 taught through the plot"
  ],
  "moralOrTakeaway": "Inspiring closing thought connecting the narrative to real-world knowledge"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (err: any) {
    console.error('Story error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate educational story' });
  }
});

// 5. AI Song Studio
apiRouter.post('/song', requireApiKey, async (req, res) => {
  try {
    const { documentText, title, genre = 'Afrobeat', mood = 'Energetic', tempo = 'Medium', language = 'English', complexity = 'standard' } = req.body;
    if (!documentText) {
      return res.status(400).json({ error: 'documentText is required' });
    }

    const prompt = `You are a musical educator and lyricist.
Transform this learning material into unforgettable, rhythmic educational song lyrics with strong meter, rhyme, and memorable mnemonic hooks.
Document Title: "${title || 'Study Material'}"
Genre: ${genre} (e.g. Afrobeat, Hip-hop, Pop, Acoustic, Children's call-and-response, Lo-fi chill)
Mood: ${mood}
Tempo: ${tempo}
Language: ${language}
Complexity: ${complexity}

Document Content:
"""
${documentText.slice(0, 40000)}
"""

Return JSON:
{
  "title": "Catchy Song Title",
  "genre": "${genre}",
  "bpmEstimate": 110,
  "mood": "${mood}",
  "mnemonicHook": "Short 1-line catchy phrase that sticks in your head forever",
  "structure": {
    "verse1": "Verse 1 lines (4-8 lines with rhyme scheme)",
    "chorus": "Chorus lines with strong repetition and high energy (4-6 lines)",
    "verse2": "Verse 2 lines diving deeper into the technical mechanics (4-8 lines)",
    "bridge": "Bridge lines offering an epiphany or shift in rhythm (4 lines)",
    "chorusRepeat": "Chorus repeat",
    "outro": "Outro fading out with key formula or summary rule"
  },
  "fullLyrics": "Complete lyrics formatted with section headings [Verse 1], [Chorus], etc. ready for rhythmic reading or singing",
  "rhythmGuide": "Instructions on the beat, cadence, syncopation, and emphasis to make it flow naturally",
  "keyConceptsMemorized": [
    "Concept 1 memorized through chorus",
    "Concept 2 memorized through verse 1"
  ]
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (err: any) {
    console.error('Song error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate educational song' });
  }
});

// 6. AI Tutor with RAG Grounding
apiRouter.post('/tutor', requireApiKey, async (req, res) => {
  try {
    const {
      message,
      history = [],
      mode = 'my_documents',
      ragContext = [],
      model = 'gemini-3.1-flash-lite',
      documentTitle = 'Uploaded Documents',
      stream = true,
    } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }

    // Supported models validation
    const allowedModels = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon'];
    const selectedModel = allowedModels.includes(model) ? model : 'gemini-3.1-flash-lite';

    // Build context string from RAG chunks
    let contextSnippet = '';
    if (Array.isArray(ragContext) && ragContext.length > 0) {
      contextSnippet = `\nRELEVANT DOCUMENT EXCERPTS FROM "${documentTitle}":\n` +
        ragContext.map((c: any, i: number) => {
          const loc = c.pageNumber ? `Page/Slide ${c.pageNumber}` : `Section ${i + 1}`;
          return `[Ref #${i + 1} (${loc})]:\n${c.text}\n`;
        }).join('\n');
    }

    // Determine system instructions based on tutor mode
    let modeInstruction = '';
    switch (mode) {
      case 'learn':
        modeInstruction = 'LEARN MODE: Teach concepts thoroughly with real-world analogies, conceptual breakdowns, and active recall checks.';
        break;
      case 'practice':
        modeInstruction = 'PRACTICE MODE: Generate interactive problems, ask the student to solve them, give immediate feedback, and correct misconceptions constructively.';
        break;
      case 'exam':
        modeInstruction = 'EXAM MODE: Provide strict examination-style questions (multiple choice or structured short-answer), time pressure tips, and mark schemes.';
        break;
      case 'simple':
        modeInstruction = 'SIMPLE EXPLANATION MODE: Explain complex concepts as if the student is 10 years old (ELI5). Use vivid everyday metaphors, zero confusing jargon without immediate plain-English translation.';
        break;
      case 'step_by_step':
        modeInstruction = 'STEP-BY-STEP MODE: Break multi-phase problems, derivations, or algorithms into clear numbered steps (Step 1, Step 2, etc.) ensuring total comprehension.';
        break;
      case 'my_documents':
      default:
        modeInstruction = 'MY DOCUMENTS MODE: Base your answers strictly and explicitly on the provided document excerpts. If an answer cannot be determined from the document excerpts, state clearly that the uploaded material does not cover it, while offering general educational guidance.';
        break;
    }

    const systemInstruction = `You are SLIDEVIBE AI TUTOR, an empathetic, brilliant, and rigorous pedagogical expert.
${modeInstruction}

IMPORTANT RETRIEVAL-AUGMENTED GENERATION (RAG) RULES:
1. Always prioritize the user's uploaded document content provided in the excerpts.
2. When referencing facts from the excerpts, cite them explicitly using [Ref #X] or [Page/Slide Y].
3. Never fabricate document page numbers or citations.
4. If the question asks about something not present in the excerpts, clearly state: "Note: This is not explicitly detailed in your uploaded slides, but according to general principles..."
5. Format mathematical equations cleanly with readable notation or LaTeX ($...$).
6. End your response with 1-2 helpful follow-up questions or actionable study suggestions.`;

    // Build conversation contents
    const contents: any[] = [];
    if (contextSnippet) {
      contents.push({
        role: 'user',
        parts: [{ text: `Here is context from my uploaded materials:${contextSnippet}\n\nPlease keep these in mind when answering my questions.` }],
      });
      contents.push({
        role: 'model',
        parts: [{ text: `Understood! I have studied the excerpts from "${documentTitle}" and will ground my tutoring in your material.` }],
      });
    }

    // Add prior message history (last 8 turns max for token and latency efficiency)
    if (Array.isArray(history)) {
      for (const h of history.slice(-8)) {
        if (h.role && h.content) {
          contents.push({
            role: h.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: h.content }],
          });
        }
      }
    }

    // Add current user message
    contents.push({
      role: 'user',
      parts: [{ text: message }],
    });

    const citations = Array.isArray(ragContext) ? ragContext.map((c: any, i: number) => ({
      refIndex: i + 1,
      pageNumber: c.pageNumber,
      heading: c.heading,
      snippet: c.text?.slice(0, 150) + '...',
    })) : [];

    const config: any = {
      systemInstruction,
    };

    // If using gemini-3.1-flash-lite, enable ThinkingLevel.MINIMAL for fastest response
    if (selectedModel === 'gemini-3.1-flash-lite') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
    }

    if (stream) {
      // Server-Sent Events (SSE) streaming mode for instantaneous time-to-first-token
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      if (typeof (res as any).flushHeaders === 'function') {
        (res as any).flushHeaders();
      }

      // Send metadata immediately
      res.write(`data: ${JSON.stringify({ type: 'metadata', modelUsed: selectedModel, citations })}\n\n`);

      try {
        const responseStream = await ai.models.generateContentStream({
          model: selectedModel,
          contents,
          config,
        });

        for await (const chunk of responseStream) {
          const chunkText = chunk.text;
          if (chunkText) {
            res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunkText })}\n\n`);
          }
        }

        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      } catch (streamErr: any) {
        console.error('Tutor stream error:', streamErr);
        res.write(`data: ${JSON.stringify({ type: 'error', error: streamErr.message || 'Stream generation failed' })}\n\n`);
        res.end();
      }
    } else {
      // Non-streaming fallback
      const response = await ai.models.generateContent({
        model: selectedModel,
        contents,
        config,
      });

      const reply = response.text || 'I apologize, but I could not formulate an answer at this moment.';
      res.json({
        reply,
        modelUsed: selectedModel,
        citations,
      });
    }
  } catch (err: any) {
    console.error('Tutor error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || 'Failed to get AI Tutor response' });
    } else {
      res.end();
    }
  }
});

// 7. High-fidelity Speech Generation via Gemini 3.8 Flash TTS
apiRouter.post('/tts', requireApiKey, async (req, res) => {
  try {
    const { text, voiceName = 'Kore', isTwoHost = false, speakerA = 'Alex', speakerB = 'Sam', dialogues = [] } = req.body;

    if (!text && (!dialogues || dialogues.length === 0)) {
      return res.status(400).json({ error: 'text or dialogues is required' });
    }

    if (isTwoHost && Array.isArray(dialogues) && dialogues.length >= 2) {
      // Use gemini-3.8-flash-tts with multiSpeakerVoiceConfig (exactly 2 speakers required)
      const parts = dialogues.slice(0, 12).map((d: any) => ({
        text: `${d.speaker || 'Alex'}: ${d.text}`,
        speechMetadata: {
          speaker: d.speaker || 'Alex',
          style: d.speaker === speakerB ? 'Curious, articulate co-host' : 'Enthusiastic, clear educator',
        },
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [
          {
            role: 'user',
            parts,
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: speakerA,
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Puck' },
                  },
                },
                {
                  speaker: speakerB,
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                  },
                },
              ],
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(500).json({ error: 'No audio generated by TTS model' });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        model: 'gemini-3.8-flash-tts',
      });
    } else {
      // Single speaker standard TTS with gemini-3.8-flash-lite-tts
      const cleanText = (text || '').slice(0, 2500); // chunk size for high responsiveness
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: 'Clear, engaging, educational narration',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voiceName || 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(500).json({ error: 'No audio generated by TTS model' });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        model: 'gemini-3.8-flash-lite-tts',
      });
    }
  } catch (err: any) {
    console.error('TTS error:', err);
    res.status(500).json({ error: err.message || 'TTS generation failed' });
  }
});

// 8. Audio Transcription via gemini-3.5-transcribe
apiRouter.post('/transcribe', requireApiKey, async (req, res) => {
  try {
    const { base64Audio, mimeType = 'audio/webm' } = req.body;
    if (!base64Audio) {
      return res.status(400).json({ error: 'base64Audio is required' });
    }

    const audioPart = {
      inlineData: {
        mimeType,
        data: base64Audio,
      },
    };

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          audioPart,
          { text: 'Transcribe this educational audio verbatim and return only the transcript text.' },
        ],
      },
    });

    res.json({
      transcript: response.text || '',
    });
  } catch (err: any) {
    console.error('Transcribe error:', err);
    res.status(500).json({ error: err.message || 'Audio transcription failed' });
  }
});
