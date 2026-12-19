/**
 * AI Helper Page
 *
 * Child-friendly AI chat interface with:
 * - Study Mode and Homework Helper Mode
 * - User messages in bubbles, AI responses as clean text
 * - File upload capability
 * - Chat history sidebar
 * - Search through previous chats
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  FlatList,
  Alert,
  Keyboard,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CopyButton, copyMessage } from '@/components/chat/CopyMessage';
import { isDroppedConnection, recoverReply } from '@/lib/chat/recoverReply';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Colors,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { Haptics, haptic } from '@/lib/haptics';
import * as DocumentPicker from 'expo-document-picker';
import chatService, { ChatMessage, Conversation } from '@/lib/api/chatService';
import { scanNotesToFile, NO_TEXT_MESSAGE, imageFileToNotesFile, NO_IMAGE_TEXT_MESSAGE } from '@/lib/scan';
import { MarkdownMathRenderer } from '@/components/MarkdownMathRenderer';
import { MarkdownMathErrorBoundary } from '@/components/MarkdownMathErrorBoundary';

import { TpcMessage } from '@/components/ChatAdBanner';
import RefreshAdBank from '@/components/RefreshAdBank';
import { AD_ZONES } from '@/components/chatAdHtml';
import { useChatAdMessages } from '@/hooks/useChatAdMessages';
import AppButton from '@/components/AppButton';
import { isAuthenticated, handleAuthError, showAuthAlert } from '@/lib/utils/authHelper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useConversations } from '@/context/ConversationContext';
import MascotSays from '@/components/mascot/MascotSays';

// Ad bar context BEFORE the learner has sent anything — a stable
// module-level constant. Once they send a message the bar gets the real
// last few turns instead (useChatAdMessages), refreshed at most every 30s.
const CHAT_AD_MESSAGES: TpcMessage[] = [
  { role: 'user', content: 'user is chatting with the AI helper' },
];

// Chat Session Types
type ChatMode = 'study' | 'homework';
type MessageSender = 'user' | 'ai';

interface ChatSession {
  id: string;
  title: string;
  mode: ChatMode;
  createdAt: string;
  messageCount: number;
  lastMessage: string;
}

interface Message {
  id: string;
  sender: MessageSender;
  content: string;
  timestamp: string;
  file?: {
    name: string;
    size: number;
    type: string;
  };
}

// Mock Data - Chat Sessions (will be replaced with API data)
const mockChatSessions: ChatSession[] = [];

// Mock Data - Sample Messages for Active Chat (will be replaced with API data)
const sampleMessages: Message[] = [];

export default function AIHelper() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Chat State
  const [messages, setMessages] = useState<Message[]>([]);
  // Real conversation turns for the ad bar (throttled; see the hook).
  const adMessages = useChatAdMessages(messages, CHAT_AD_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<any>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);

  // Use global conversation context for instant loading
  const {
    conversations,
    isLoadingConversations,
    refreshConversations,
  } = useConversations();

  // Refs
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);

  // Filter chat sessions based on search
  const filteredSessions = conversations.filter((session) => {
    const title = session.title || 'New Conversation';
    const cleanSearchQuery = searchQuery.trim();
    const cleanTitle = title.trim();
    return cleanTitle.toLowerCase().includes(cleanSearchQuery.toLowerCase());
  });

  useEffect(() => {
    // Refresh conversation history on screen mount and when history modal opens
    refreshConversations(true);
  }, []);

  useEffect(() => {
    if (showHistory) {
      refreshConversations(true);
    }
  }, [showHistory]);

  useEffect(() => {
    // Scroll to bottom when messages change
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages]);


  useEffect(() => {
    // Add keyboard listeners - use different events for iOS vs Android
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const keyboardShowListener = Keyboard.addListener(
      showEvent,
      () => {
        setIsKeyboardVisible(true);
        // Scroll to bottom when keyboard shows
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      }
    );

    const keyboardHideListener = Keyboard.addListener(
      hideEvent,
      () => {
        setIsKeyboardVisible(false);
      }
    );

    return () => {
      keyboardShowListener.remove();
      keyboardHideListener.remove();
    };
  }, []);

  // Refresh conversations when history modal opens
  useEffect(() => {
    if (showHistory) {
      refreshConversations();
    }
  }, [showHistory, refreshConversations]);

  const handleSend = async () => {
    if (isTyping) {
      haptic.error();
      return;
    }

    if (!inputText.trim() && !uploadedFile) {
      haptic.error();
      return;
    }

    haptic.tap();

    // Set typing state immediately
    setIsTyping(true);

    let fileContent = '';
    let fileName = '';
    let isImage = false;
    
    // Upload and extract file if present
    if (uploadedFile) {
      try {
        const extractResult = await chatService.uploadAndExtractFile(
          uploadedFile.uri,
          uploadedFile.name,
          uploadedFile.mimeType || 'application/octet-stream'
        );
        
        if (extractResult.success) {
          isImage = extractResult.isImage || false;
          if (!isImage && extractResult.extractedText) {
            fileContent = extractResult.extractedText;
            fileName = extractResult.fileName;
          } else if (isImage) {
            fileName = extractResult.fileName;
          }
        }
      } catch (error) {
        Alert.alert('Error', 'Failed to process file. Please try again.');
        setIsTyping(false);
        return;
      }
    }

    // Add user message
    const newMessage: Message = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      content: inputText.trim(),
      timestamp: new Date().toISOString(),
      ...(uploadedFile && { file: uploadedFile }),
    };

    setMessages([...messages, newMessage]);
    setInputText('');
    setUploadedFile(null);

    // Prepare chat messages for API
    const chatMessages: ChatMessage[] = [
      ...messages.map((m) => ({
        role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.content,
      })),
      {
        role: 'user' as 'user' | 'assistant',
        content: isImage
          ? `${inputText.trim()}\n\n[Image: ${fileName}]\n(I've uploaded an image for you to analyze)`
          : fileContent
          ? `${inputText.trim()}\n\n[File: ${fileName}]\n${fileContent}`
          : inputText.trim(),
      },
    ];

    // Stream AI response from API
    let fullAIResponse = '';
    const sentTextForRecovery = String(chatMessages[chatMessages.length - 1]?.content ?? '');
    await chatService.streamChat(
      {
        messages: chatMessages,
        mode: 'study',
        conversationId: currentConversationId || undefined,
      },
      (chunk) => {
        // Handle streaming chunks
        fullAIResponse += chunk;
        setMessages((prev) => {
          const lastMsg = prev[prev.length - 1];
          if (lastMsg && lastMsg.sender === 'ai') {
            // Update existing AI message
            return [
              ...prev.slice(0, -1),
              { ...lastMsg, content: fullAIResponse },
            ];
          } else {
            // Create new AI message
            return [
              ...prev,
              {
                id: `msg-${Date.now()}`,
                sender: 'ai',
                content: fullAIResponse,
                timestamp: new Date().toISOString(),
              },
            ];
          }
        });
      },
      (fullContent, conversationId) => {
        // Handle completion
        haptic.select(); // Kito's reply landed — the lightest tick
        setIsTyping(false);
        setCurrentConversationId(conversationId);
        // Reload conversations to update list with newly created chat
        refreshConversations(true);
      },

      (error) => {
        // iOS drops the request when the app goes to the background, but the
        // backend still saves Kito's reply (and sends "Kito replied"). Keep
        // "typing" and pull the saved reply instead of showing an error.
        if (isDroppedConnection(error)) {
          recoverReply(currentConversationId || '', sentTextForRecovery).then((r) => {
            setIsTyping(false);
            if (r) {
              setMessages(r.messages);
              setCurrentConversationId(r.conversationId);
            }
            else Alert.alert('Connection lost', "Kito's reply didn't arrive. Pull down or reopen the chat to load it.");
          });
          return;
        }
        setIsTyping(false);
        Alert.alert('Error', error);
      }
    );
  };


  const handleFileUpload = async () => {
    haptic.tap();
    setShowFileUpload(true);
  };

  const handlePickFile = async () => {
    haptic.tap();
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'image/*',
          'text/*',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }

      if (result.assets && result.assets.length > 0) {
        let file: any = result.assets[0];
        // Photos: read the text on the phone, since the server can't read images.
        const fromImage = await imageFileToNotesFile(file);
        if (fromImage.status === 'no_text') {
          Alert.alert('No text found', NO_IMAGE_TEXT_MESSAGE);
          return;
        }
        if (fromImage.status === 'ready') file = fromImage.file;
        setUploadedFile(file);
        setShowFileUpload(false);

        Alert.alert(
          'File Uploaded',
          `${file.name} has been added to your message. You can now send it to the AI for help.`,
          [
            {
              text: 'OK',
              onPress: () => {
                // Focus input after file upload
                inputRef.current?.focus();
              },
            },
          ]
        );
      }
    } catch (error) {
      Alert.alert(
        'Error',
        'Failed to select file. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  /** Camera scan of paper notes → the same attachment slot a picked file uses. */
  const handleScanNotes = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const scanned = await scanNotesToFile();
      if (scanned.status === 'no_text') {
        Alert.alert('No text found', NO_TEXT_MESSAGE);
        return;
      }
      if (scanned.status !== 'ready') return;
      setUploadedFile(scanned.file as any);
      setShowFileUpload(false);
    } catch (error) {
      console.error('Error scanning notes:', error);
      Alert.alert('Error', 'Could not scan your notes. Please try again.');
    }
  };

  const handleRemoveFile = () => {
    haptic.tap();
    setUploadedFile(null);
  };

  const handleCloseFileUpload = () => {
    haptic.tap();
    setShowFileUpload(false);
  };

  const handleNewChat = async () => {
    haptic.tap();
    setMessages([]);
    setInputText('');
    setCurrentConversationId(null);
    setShowHistory(false);
    setSearchQuery('');
    inputRef.current?.focus();
  };

  const handleOpenSession = async (conversationId: string) => {
    haptic.tap();
    setShowHistory(false);

    try {
      // Load conversation with messages
      const conversation = await chatService.getConversation(conversationId);
      console.log('[AI Helper] getConversation raw response:', JSON.stringify(conversation)?.slice(0, 500));

      setCurrentConversationId(conversationId);

      // Backend returns { id, title, messages: [...], ... }
      // Guard against missing/undefined messages array
      const rawMessages: any[] = Array.isArray(conversation?.messages)
        ? conversation.messages
        : [];

      console.log('[AI Helper] messages from backend:', rawMessages.length, rawMessages[0]);

      // Convert backend messages to frontend format
      const frontendMessages: Message[] = rawMessages.map((msg: any) => {
        const role = String(msg.role || msg.sender || msg.type || '').toLowerCase();
        const isUser = role === 'user' || role === 'human';
        return {
          id: msg.id ?? `msg-${Math.random()}`,
          sender: isUser ? 'user' : 'ai',
          content: msg.content ?? msg.text ?? '',
          timestamp: msg.timestamp ?? msg.createdAt ?? new Date().toISOString(),
        };
      });


      console.log('[AI Helper] Setting', frontendMessages.length, 'messages');
      setMessages(frontendMessages);

      // Scroll to the most recent message after history loads
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: false });
      }, 150);
    } catch (error) {
      console.error('[AI Helper] handleOpenSession error:', error);
      Alert.alert('Error', 'Failed to load conversation. Please make sure you are logged in.');
    }
  };


  const handleDeleteSession = (conversationId: string) => {
    haptic.warning();
    Alert.alert(
      'Delete Chat',
      'Are you sure you want to delete this chat?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await chatService.deleteConversation(conversationId);
              await refreshConversations();
              
              // If we deleted the current conversation, clear it
              if (currentConversationId === conversationId) {
                setMessages([]);
                setCurrentConversationId(null);
              }
              
              Alert.alert('Success', 'Chat deleted');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete chat');
            }
          },
        },
      ]
    );
  };

  const handleUpgradeToPro = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/pricing');
  };

  const getTimeAgo = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / 60000);

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
  };

  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    const isUser = item.sender === 'user';

    return (
      <View
        key={item.id}
        style={[
          styles.messageContainer,
          isUser ? styles.messageContainerUser : styles.messageContainerAI,
        ]}
      >
        {isUser ? (
          <>
            <Pressable onLongPress={() => copyMessage(item.content)} delayLongPress={350} style={styles.userMessageBubble}>
              {item.file && (
                <View style={styles.fileAttachment}>
                  <Ionicons name="document" size={20} color="#FFFFFF" />
                  <Text style={styles.fileName}>{item.file.name}</Text>
                </View>
              )}
              <Text style={styles.userMessageText}>{item.content}</Text>
            </Pressable>
            <Text style={styles.messageTime}>{getTimeAgo(item.timestamp)}</Text>
          </>
        ) : (
          <>
            <Pressable onLongPress={() => copyMessage(item.content)} delayLongPress={350} style={styles.aiMessageContainer}>
              <MarkdownMathErrorBoundary>
                <MarkdownMathRenderer content={item.content} />
              </MarkdownMathErrorBoundary>
            </Pressable>
            <CopyButton text={item.content} />
            <Text style={styles.messageTime}>{getTimeAgo(item.timestamp)}</Text>
          </>
        )}
      </View>
    );
  };

  const formatAIResponse = (response: string): string => {
    // Format mathematical expressions and add visual structure
    // Replace common LaTeX patterns with child-friendly notation
    return response
      .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)') // Convert fractions to simple format
      .replace(/\\sqrt\{([^}]+)\}/g, '√($1)') // Convert sqrt to unicode
      .replace(/\\cdot/g, '×') // Convert multiplication
      .replace(/\\times/g, '×') // Alternative multiplication
      .replace(/\\div/g, '÷') // Convert division
      .replace(/\^2/g, '²') // Convert power of 2
      .replace(/\^3/g, '³') // Convert power of 3
      .replace(/\\pi/g, 'π') // Convert pi
      .replace(/\\theta/g, 'θ') // Convert theta
      .replace(/\\alpha/g, 'α') // Convert alpha
      .replace(/\\beta/g, 'β') // Convert beta
      .replace(/```(\w+)?\n([\s\S]*?)```/g, '📝 **Code:**\n\n$2\n\n---') // Format code blocks
      .replace(/`([^`]+)`/g, '⚙️ $1') // Format inline code
      .replace(/\*\*([^*]+)\*\*/g, '**$1**'); // Preserve bold for emphasis
  };

  const renderChatSession = (session: Conversation) => {
    console.log('[AI Helper] Rendering conversation card:', session.id, session.title);
    return (
      <TouchableOpacity
        key={session.id}
        style={styles.conversationCard}
        onPress={() => handleOpenSession(session.id)}
        activeOpacity={0.7}
      >
        <View style={styles.conversationCardLeft}>
          <View style={styles.conversationIcon}>
            <Ionicons name="chatbubble" size={22} color="#FFFFFF" />
          </View>
          <View style={styles.conversationInfo}>
            <Text style={styles.conversationTitle} numberOfLines={2}>
              {session.title || 'New Conversation'}
            </Text>
            <View style={styles.conversationMeta}>
              <Text style={styles.messageCount}>
                {getTimeAgo(session.createdAt)}
              </Text>
            </View>
          </View>
        </View>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={(e) => {
            e.stopPropagation();
            handleDeleteSession(session.id);
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="trash-outline" size={20} color={Colors.text.tertiary} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const renderTypingIndicator = () => {
    if (!isTyping) return null;

    return (
      <View style={styles.typingIndicator}>
        <View style={styles.typingDot} />
        <View style={[styles.typingDot, styles.typingDotDelay1]} />
        <View style={[styles.typingDot, styles.typingDotDelay2]} />
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.6}
          >
            <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.historyButton}
            onPress={() => {
              setSearchQuery(''); // Ensure search query is cleared
              refreshConversations(); // Reload conversations when opening history
              setShowHistory(true);
            }}
            activeOpacity={0.6}
          >
            <Ionicons name="time-outline" size={20} color={Colors.text.primary} />
          </TouchableOpacity>
        </View>


        <TouchableOpacity
          style={styles.upgradeButton}
          onPress={handleUpgradeToPro}
          activeOpacity={0.9}
        >
          <Ionicons name="diamond" size={18} color={Colors.secondary} />
        </TouchableOpacity>
      </View>


      {/* Chat Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        style={{ flex: 1 }}
        contentContainerStyle={styles.messagesContainer}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={renderTypingIndicator}
        ListEmptyComponent={
          // A fresh chat opens on the mascot rather than a blank page.
          <View style={{ paddingTop: 48, paddingHorizontal: 8 }}>
            <MascotSays
              text="Stuck on something? Ask me."
              detail="A topic, a past question, or a photo of your notes."
              mood="wave"
            />
          </View>
        }
        ListFooterComponentStyle={styles.listFooter}
        keyboardShouldPersistTaps="handled"
      />


      {/* Ad bar — its context is the real conversation (last few turns),
          advanced only when the learner sends a message and at most every
          30s, so a fast exchange does not reload the ad per message. The
          current ad stays up while the next context resolves. */}
      <RefreshAdBank zone={AD_ZONES.helper} messages={adMessages} context="user is chatting with the AI helper" slots={1} />

      {/* Input Area */}
      <View style={[styles.inputArea, { paddingBottom: isKeyboardVisible ? Spacing.md : insets.bottom + Spacing.md, marginBottom: isKeyboardVisible ? 0 : 0 }]}>
        <TouchableOpacity
          style={styles.uploadButton}
          onPress={handleFileUpload}
          activeOpacity={0.6}
        >
          {uploadedFile ? (
            <View style={styles.uploadedFileBadge}>
              <Ionicons name="checkmark" size={10} color="#FFFFFF" />
            </View>
          ) : (
            <Ionicons name="attach" size={16} color={Colors.primary} />
          )}
        </TouchableOpacity>

        <View style={styles.inputContainer}>
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder="Ask me to explain anything..."
            placeholderTextColor={Colors.text.tertiary}
            value={inputText}
            onChangeText={setInputText}
            multiline
            numberOfLines={1}
            textAlignVertical="center"
            onSubmitEditing={handleSend}
          />

          {inputText.length > 0 && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => setInputText('')}
              activeOpacity={0.6}
            >
              <Ionicons name="close-circle" size={16} color={Colors.text.tertiary} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.sendButton,
            (!inputText.trim() && !uploadedFile) && styles.sendButtonDisabled,
            isTyping && styles.sendButtonDisabled,
          ]}
          onPress={handleSend}
          disabled={(!inputText.trim() && !uploadedFile) || isTyping}
          activeOpacity={0.8}
        >
          {isTyping ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="send" size={16} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </View>

      {/* Chat History Modal */}
      <Modal
        visible={showHistory}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowHistory(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowHistory(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.historyModal, { paddingBottom: insets.bottom }]}>

                <View style={styles.historyHeader}>
                  <Text style={styles.historyTitle}>Chat History</Text>
                  <TouchableOpacity
                    style={styles.closeHistoryButton}
                    onPress={() => setShowHistory(false)}
                    activeOpacity={0.6}
                  >
                    <Ionicons name="close" size={24} color={Colors.text.primary} />
                  </TouchableOpacity>
                </View>

                {/* Search */}
                <View style={styles.searchContainer}>
                  <Ionicons name="search" size={20} color={Colors.text.tertiary} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search chats..."
                    placeholderTextColor={Colors.text.tertiary}
                    value={searchQuery}
                    onChangeText={(text) => {
                      setSearchQuery(text.trim());
                    }}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity
                      style={styles.clearSearchButton}
                      onPress={() => setSearchQuery('')}
                      activeOpacity={0.6}
                    >
                      <Ionicons name="close-circle" size={16} color={Colors.text.tertiary} />
                    </TouchableOpacity>
                  )}
                </View>

                {/* New Chat Button */}
                <AppButton
                  title="Start New Chat"
                  onPress={handleNewChat}
                  style={styles.newChatButtonBig}
                />

                {/* Chat List */}
                <ScrollView
                  style={styles.chatList}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
                >
                  {console.log('[AI Helper] Conditional rendering check:', {
                    isLoadingConversations,
                    filteredLength: filteredSessions.length,
                    condition: isLoadingConversations ? 'LOADING' : filteredSessions.length === 0 ? 'EMPTY' : 'RENDER'
                  })}
                  {isLoadingConversations && conversations.length === 0 ? (
                    <View style={styles.loadingContainer}>
                      <ActivityIndicator size="large" color={Colors.primary} />
                      <Text style={styles.loadingText}>Loading conversations...</Text>
                    </View>
                  ) : filteredSessions.length === 0 ? (

                    <View style={styles.emptyHistory}>
                      <View style={styles.emptyIconContainer}>
                        <Ionicons name="chatbubbles-outline" size={80} color={Colors.text.tertiary} />
                      </View>
                      <Text style={styles.emptyTitle}>No conversations yet</Text>
                      <Text style={styles.emptySubtitle}>
                        {searchQuery ? 'Try a different search term' : 'Start your first chat!'}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.conversationList}>
                      {filteredSessions.map(renderChatSession)}
                    </View>
                  )}
                </ScrollView>
            </View>
          </View>
        </TouchableWithoutFeedback>

      </Modal>


      {/* File Upload Modal */}
      <Modal
        visible={showFileUpload}
        transparent={true}
        animationType="slide"
        onRequestClose={handleCloseFileUpload}
      >
        <TouchableWithoutFeedback onPress={handleCloseFileUpload}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={[styles.fileUploadModal, { paddingBottom: insets.bottom }]}>
                <View style={styles.fileUploadHeader}>
                  <Text style={styles.fileUploadTitle}>Upload File</Text>
                  <TouchableOpacity
                    style={styles.closeFileUploadButton}
                    onPress={handleCloseFileUpload}
                    activeOpacity={0.6}
                  >
                    <Ionicons name="close" size={24} color={Colors.text.primary} />
                  </TouchableOpacity>
                </View>

                <View style={styles.fileUploadContent}>
                  {uploadedFile ? (
                    <View style={styles.selectedFileArea}>
                      <View style={styles.fileIconContainer}>
                        <Ionicons name="document" size={48} color={Colors.primary} />
                      </View>
                      <View style={styles.fileInfo}>
                        <Text style={styles.fileName}>{uploadedFile.name}</Text>
                        <Text style={styles.fileSize}>
                          {uploadedFile.size ? `${(uploadedFile.size / 1024).toFixed(2)} KB` : 'Unknown size'}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.removeFileButton}
                        onPress={handleRemoveFile}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="trash" size={20} color="#DC2626" />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.uploadArea}
                      onPress={handlePickFile}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="cloud-upload" size={64} color={Colors.primary} />
                      <Text style={styles.uploadTitle}>Tap to Upload File</Text>
                      <Text style={styles.uploadDescription}>
                        Upload documents, images, or PDFs for AI help
                      </Text>
                      <TouchableOpacity
                        onPress={handleScanNotes}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel="Scan notes with the camera"
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 }}
                      >
                        <Ionicons name="scan" size={20} color={Colors.primary} />
                        <Text style={{ color: Colors.primary, fontSize: 16, fontWeight: '600' }}>
                          Scan notes with camera
                        </Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  )}

                  <View style={styles.uploadInstructions}>
                    <Text style={styles.instructionsTitle}>Supported Formats</Text>
                    <View style={styles.instructionsList}>
                      <View style={styles.instructionItem}>
                        <Ionicons name="checkmark" size={16} color={Colors.secondary} />
                        <Text style={styles.instructionText}>PDF files (.pdf)</Text>
                      </View>
                      <View style={styles.instructionItem}>
                        <Ionicons name="checkmark" size={16} color={Colors.secondary} />
                        <Text style={styles.instructionText}>Word documents (.doc, .docx)</Text>
                      </View>
                      <View style={styles.instructionItem}>
                        <Ionicons name="checkmark" size={16} color={Colors.secondary} />
                        <Text style={styles.instructionText}>Images (.jpg, .png)</Text>
                      </View>
                      <View style={styles.instructionItem}>
                        <Ionicons name="checkmark" size={16} color={Colors.secondary} />
                        <Text style={styles.instructionText}>Text files (.txt)</Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Mode Description */}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyButton: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF3E7',
    borderColor: '#FED7AA',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(245, 158, 11, 0.2)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 3,
  },
  newChatButton: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesContainer: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  messageContainer: {
    marginBottom: Spacing.md,
  },
  messageContainerUser: {
    alignItems: 'flex-end',
  },
  messageContainerAI: {
    alignItems: 'flex-start',
  },
  userMessageBubble: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    maxWidth: '80%',
    ...Shadows.small,
  },
  userMessageText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: '#FFFFFF',
    lineHeight: 22,
  },
  aiMessageContainer: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    maxWidth: '95%',
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  aiMessageText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 15,
    color: Colors.text.primary,
    lineHeight: 24,
  },
  aiMessageTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 16,
    color: Colors.primary,
    marginBottom: Spacing.sm,
  },
  aiMessageSection: {
    marginBottom: Spacing.md,
  },
  aiMessageList: {
    marginLeft: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  aiMessageListItem: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
    lineHeight: 20,
  },
  aiMessageHighlight: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  aiMessageNumber: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '700',
  },
  aiMessageStep: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  aiMessageBox: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginLeft: Spacing.lg,
  },
  aiMessageSuccess: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.secondary,
    fontWeight: '600',
  },
  aiMessageWarning: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.warning,
    fontWeight: '600',
  },
  aiMessageInfo: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  aiMessageCode: {
    fontSize: 15,
    color: Colors.primary,
    backgroundColor: Colors.background.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    fontFamily: 'monospace',
  },
  messageTime: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.tertiary,
    marginTop: Spacing.xs,
  },
  fileAttachment: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F4FC',
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  fileName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: '#FFFFFF',
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: Colors.ui.border,
    marginTop: Spacing.sm,
  },
  typingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    marginHorizontal: 2,
  },
  typingDotDelay1: {
    opacity: 0.6,
  },
  typingDotDelay2: {
    opacity: 0.3,
  },
  listFooter: {
    paddingTop: Spacing.md,
  },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    gap: Spacing.sm,
  },
  uploadButton: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.pill,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadedFileBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.sm,
    minHeight: 48,
  },
  input: {
    flex: 1,
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    paddingVertical: Spacing.sm,
  },
  clearButton: {
    padding: Spacing.xs,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.medium,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  historyModal: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: Spacing.md,
    maxHeight: '85%',
    flex: 1,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  historyTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 24,
    color: Colors.text.primary,
  },
  closeHistoryButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
    marginHorizontal: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    paddingVertical: Spacing.sm,
  },
  clearSearchButton: {
    padding: Spacing.xs,
  },
  newChatButtonBig: {
    marginBottom: Spacing.lg,
    marginHorizontal: Spacing.lg,
  },
  chatList: {
    flexGrow: 1,
    flexShrink: 1,
    paddingHorizontal: Spacing.lg,
  },
  // Conversation Card Styles
  conversationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.small,
  },
  conversationCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: Spacing.md,
  },
  conversationIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  conversationInfo: {
    flex: 1,
    gap: Spacing.xs,
  },
  conversationTitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
    lineHeight: 22,
  },
  conversationMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  messageCount: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },
  metaSeparator: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.tertiary,
  },
  timeAgo: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.tertiary,
  },
  deleteButton: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  conversationList: {
    gap: Spacing.sm,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl,
    gap: Spacing.md,
  },
  loadingText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: BorderRadius.xl,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderStyle: 'dashed',
  },
  emptyTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  emptySubtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
  emptyHistory: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  fileUploadModal: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: Spacing.md,
  },
  fileUploadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  fileUploadTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 24,
    color: Colors.text.primary,
  },
  closeFileUploadButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileUploadContent: {
    paddingHorizontal: Spacing.lg,
  },
  uploadArea: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderStyle: 'dashed',
    marginBottom: Spacing.xl,
  },
  uploadTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  uploadDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  selectedFileArea: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.primary,
    marginBottom: Spacing.xl,
  },
  fileIconContainer: {
    width: 72,
    height: 72,
    borderRadius: BorderRadius.lg,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  fileInfo: {
    flex: 1,
  },
  fileSize: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  removeFileButton: {
    padding: Spacing.md,
  },
  uploadInstructions: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  instructionsTitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
    marginBottom: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  instructionsList: {
    gap: Spacing.sm,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  instructionText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
  },
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 8,
  },
});