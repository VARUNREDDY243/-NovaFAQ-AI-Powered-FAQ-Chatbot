import type { SupportedLanguage } from '../types/chat';

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  speechLocale: string;
  placeholder: string;
  welcomeHeadline: string;
  welcomeHighlight: string;
  welcomeGreeting: (totalFaqs: number) => string;
  suggestedPrompts: Array<{ category: string; question: string }>;
  quickFollowups: string[];
}

export const LANGUAGE_OPTIONS: Record<SupportedLanguage, LanguageOption> = {
  en: {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    speechLocale: 'en-US',
    placeholder:
      'Ask a question in English (or tap the mic to speak)...',
    welcomeHeadline: 'Ask anything across',
    welcomeHighlight: 'six knowledge domains',
    welcomeGreeting: (totalFaqs) =>
      `Hello! I'm NovaFAQ, your NLP-powered FAQ assistant. Ask me anything about Education, College, Technology, Artificial Intelligence, Programming, or General Knowledge—I'll match your question against ${totalFaqs} verified FAQs using TF-IDF and Cosine Similarity.`,
    suggestedPrompts: [
      {
        category: 'Artificial Intelligence',
        question: 'How does TF-IDF work in Natural Language Processing?',
      },
      {
        category: 'Artificial Intelligence',
        question: 'What is Cosine Similarity and how is it used in FAQ chatbots?',
      },
      {
        category: 'Programming',
        question: 'Why is Python so popular for Artificial Intelligence and data science?',
      },
      {
        category: 'Education',
        question: 'What is the Pomodoro Technique for studying?',
      },
      {
        category: 'College',
        question: 'How can college students find internships in their field?',
      },
      {
        category: 'Technology',
        question: 'What is the difference between HTTP and HTTPS?',
      },
    ],
    quickFollowups: [
      'What is NLP?',
      'How is GPA calculated?',
      'Explain cloud computing',
      'List vs tuple in Python',
      'Why is the sky blue?',
    ],
  },
  te: {
    code: 'te',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    speechLocale: 'te-IN',
    placeholder:
      'తెలుగులో మీ ప్రశ్నను టైప్ చేయండి లేదా మైక్ ఉపయోగించి మాట్లాడండి...',
    welcomeHeadline: 'ఆరు ప్రధాన విభాగాలలో',
    welcomeHighlight: 'తెలుగులో ఏదైనా అడగండి',
    welcomeGreeting: (totalFaqs) =>
      `నమస్కారం! నేను NovaFAQ, మీ AI FAQ సహాయకుడిని. విద్య, కళాశాల, టెక్నాలజీ, ఆర్టిఫిషియల్ ఇంటెలిజెన్స్, ప్రోగ్రామింగ్ లేదా జనరల్ నాలెడ్జ్ గురించి తెలుగులో అడగండి—నేను ${totalFaqs} FAQల నుండి TF-IDF మరియు Cosine Similarity ద్వారా సరైన సమాధానాన్ని అందిస్తాను.`,
    suggestedPrompts: [
      {
        category: 'Artificial Intelligence',
        question: 'ఆర్టిఫిషియల్ ఇంటెలిజెన్స్ (AI) అంటే ఏమిటి?',
      },
      {
        category: 'Artificial Intelligence',
        question: 'న్యాచురల్ లాంగ్వేజ్ ప్రాసెసింగ్ (NLP) అంటే ఏమిటి?',
      },
      {
        category: 'Programming',
        question: 'AI మరియు డేటా సైన్స్ కోసం పైథాన్ ఎందుకు అంత ప్రాచుర్యం పొందింది?',
      },
      {
        category: 'Education',
        question: 'చదువు కోసం పోమోడోరో టెక్నిక్ అంటే ఏమిటి?',
      },
      {
        category: 'College',
        question: 'కాలేజీలో GPA ఎలా లెక్కిస్తారు?',
      },
      {
        category: 'General Knowledge',
        question: 'పగటిపూట ఆకాశం నీలంగా ఎందుకు కనిపిస్తుంది?',
      },
    ],
    quickFollowups: [
      'క్లౌడ్ కంప్యూటింగ్ అంటే ఏమిటి?',
      'HTTP మరియు HTTPS మధ్య తేడా ఏమిటి?',
      'కాలేజీ ఇంటర్న్‌షిప్ ఎలా పొందాలి?',
      'ఫోటోసింథసిస్ ఎలా పనిచేస్తుంది?',
    ],
  },
  hi: {
    code: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    speechLocale: 'hi-IN',
    placeholder:
      'हिन्दी में अपना प्रश्न टाइप करें या माइक दबाकर बोलें...',
    welcomeHeadline: 'छह ज्ञान क्षेत्रों में',
    welcomeHighlight: 'हिन्दी में कुछ भी पूछें',
    welcomeGreeting: (totalFaqs) =>
      `नमस्ते! मैं NovaFAQ हूँ, आपका AI FAQ सहायक। शिक्षा, कॉलेज, टेक्नोलॉजी, आर्टिफिशियल इंटेलिजेंस, प्रोग्रामिंग या सामान्य ज्ञान से जुड़ा कोई भी प्रश्न हिन्दी में पूछें—मैं TF-IDF और Cosine Similarity की मदद से ${totalFaqs} FAQs में से सटीक उत्तर खोजूँगा।`,
    suggestedPrompts: [
      {
        category: 'Artificial Intelligence',
        question: 'आर्टिफिशियल इंटेलिजेंस (AI) क्या है?',
      },
      {
        category: 'Artificial Intelligence',
        question: 'नेचुरल लैंग्वेज प्रोसेसिंग (NLP) क्या है?',
      },
      {
        category: 'Programming',
        question: 'AI और डेटा साइंस के लिए Python इतना लोकप्रिय क्यों है?',
      },
      {
        category: 'Education',
        question: 'पढ़ाई के लिए पोमोडोरो तकनीक क्या है?',
      },
      {
        category: 'College',
        question: 'कॉलेज में GPA कैसे निकाला जाता है?',
      },
      {
        category: 'General Knowledge',
        question: 'दिन के समय आकाश नीला क्यों दिखाई देता है?',
      },
    ],
    quickFollowups: [
      'क्लाउड कंप्यूटिंग क्या है?',
      'HTTP और HTTPS में क्या अंतर है?',
      'कॉलेज में इंटर्नशिप कैसे खोजें?',
      'प्रकाश की गति कितनी होती है?',
    ],
  },
};

export const LANGUAGE_LIST: LanguageOption[] = [
  LANGUAGE_OPTIONS.en,
  LANGUAGE_OPTIONS.te,
  LANGUAGE_OPTIONS.hi,
];
