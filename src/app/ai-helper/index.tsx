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
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Colors,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import * as DocumentPicker from 'expo-document-picker';
import chatService, { ChatMessage, Conversation } from '@/lib/api/chatService';
import { isAuthenticated, handleAuthError, showAuthAlert } from '@/lib/utils/authHelper';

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
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<any>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);

  // Refs
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);

  // Filter chat sessions based on search
  const filteredSessions = conversations.filter((session) => {
    const title = session.title || 'New Conversation';
    const cleanSearchQuery = searchQuery.trim(); // Remove any surrounding whitespace
    const cleanTitle = title.trim();
    const matches = cleanTitle.toLowerCase().includes(cleanSearchQuery.toLowerCase());
    console.log('🔍 [AI Helper] Filtering session:', {
      id: session.id,
      title: cleanTitle,
      searchQuery: cleanSearchQuery,
      matches: matches
    });
    return matches;
  });

  // Debug logging
  console.log('📊 [AI Helper] Conversation state:', {
    total: conversations.length,
    filtered: filteredSessions.length,
    searchQuery: searchQuery,
    isLoading: isLoadingConversations
  });

  useEffect(() => {
    // Scroll to bottom when messages change
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages]);

  useEffect(() => {
    // Load conversations on mount
    loadConversations();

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

  // Ensure search query is reset when history modal opens
  useEffect(() => {
    if (showHistory) {
      console.log('🔧 [AI Helper] History modal opened, clearing search query');
      setSearchQuery('');
    }
  }, [showHistory]);

  const loadConversations = async () => {
    try {
      console.log('🔄 [AI Helper] Loading conversations...');

      // Check if user is authenticated first
      const authenticated = await isAuthenticated();
      if (!authenticated) {
        console.warn('⚠️  [AI Helper] User not authenticated');
        showAuthAlert({ response: { status: 401 } }, Alert);
        return;
      }

      setIsLoadingConversations(true);
      const convs = await chatService.getConversations();
      console.log('✅ [AI Helper] Conversations loaded:', convs.length, 'conversations');

      // Debug: Log first few conversations to see their structure
      if (convs.length > 0) {
        console.log('📝 [AI Helper] Sample conversations:', JSON.stringify(convs.slice(0, 3), null, 2));
        console.log('📝 [AI Helper] First conversation title:', convs[0]?.title);
        console.log('📝 [AI Helper] First conversation structure:', Object.keys(convs[0] || {}));
      }

      setConversations(convs);
      setIsLoadingConversations(false);
    } catch (error) {
      console.error('❌ [AI Helper] Failed to load conversations:', error);
      const message = handleAuthError(error);
      Alert.alert('Error', message);
      setIsLoadingConversations(false);
    }
  };

  const handleSend = async () => {
    if (isTyping) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    if (!inputText.trim() && !uploadedFile) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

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
        console.error('File upload error:', error);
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
        setIsTyping(false);
        setCurrentConversationId(conversationId);
        // Reload conversations to update list
        loadConversations();
      },
      (error) => {
        // Handle error
        setIsTyping(false);
        Alert.alert('Error', error);
      }
    );
  };


  const handleFileUpload = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowFileUpload(true);
  };

  const handlePickFile = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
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
        const file = result.assets[0];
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
      console.error('Error picking file:', error);
      Alert.alert(
        'Error',
        'Failed to select file. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const handleRemoveFile = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setUploadedFile(null);
  };

  const handleCloseFileUpload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowFileUpload(false);
  };

  const handleNewChat = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setMessages([]);
    setInputText('');
    setCurrentConversationId(null);
    setShowHistory(false);
    setSearchQuery('');
    inputRef.current?.focus();
  };

  const handleOpenSession = async (conversationId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowHistory(false);

    try {
      console.log('🔄 [AI Helper] Opening conversation:', conversationId);
      // Load conversation with messages
      const conversation = await chatService.getConversation(conversationId);
      setCurrentConversationId(conversationId);

      console.log('✅ [AI Helper] Conversation opened:', conversation.messages?.length || 0, 'messages');

      // Convert backend messages to frontend format
      const frontendMessages: Message[] = conversation.messages.map((msg: any) => ({
        id: msg.id,
        sender: msg.role === 'user' ? 'user' : 'ai',
        content: msg.content,
        timestamp: msg.timestamp,
      }));

      setMessages(frontendMessages);
    } catch (error) {
      console.error('❌ [AI Helper] Failed to load conversation:', error);
      Alert.alert('Error', 'Failed to load conversation. Please make sure you are logged in.');
    }
  };

  const handleDeleteSession = (conversationId: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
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
              await loadConversations();
              
              // If we deleted the current conversation, clear it
              if (currentConversationId === conversationId) {
                setMessages([]);
                setCurrentConversationId(null);
              }
              
              Alert.alert('Success', 'Chat deleted');
            } catch (error) {
              console.error('Failed to delete conversation:', error);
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
            <View style={styles.userMessageBubble}>
              {item.file && (
                <View style={styles.fileAttachment}>
                  <Ionicons name="document" size={20} color="#FFFFFF" />
                  <Text style={styles.fileName}>{item.file.name}</Text>
                </View>
              )}
              <Text style={styles.userMessageText}>{item.content}</Text>
            </View>
            <Text style={styles.messageTime}>{getTimeAgo(item.timestamp)}</Text>
          </>
        ) : (
          <>
            <View style={styles.aiMessageContainer}>
              <Text style={styles.aiMessageText}>{formatAIResponse(item.content)}</Text>
            </View>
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
    console.log('🎨 [AI Helper] Rendering conversation:', {
      id: session.id,
      title: session.title,
      messageCount: session.messageCount,
      createdAt: session.createdAt
    });

    return (
      <TouchableOpacity
        key={session.id}
        style={styles.chatSessionCard}
        onPress={() => handleOpenSession(session.id)}
        activeOpacity={0.7}
      >
        <View style={styles.chatSessionContent}>
          <View style={[
            styles.modeIcon,
            { backgroundColor: Colors.primary }
          ]}>
            <Ionicons
              name="book"
              size={20}
              color="#FFFFFF"
            />
          </View>

          <View style={styles.chatSessionInfo}>
            <Text style={styles.chatSessionTitle} numberOfLines={1}>
              {session.title || 'New Conversation'}
            </Text>
            <Text style={styles.chatSessionMeta}>
              {session.messageCount || 0} messages • {getTimeAgo(session.createdAt || new Date().toISOString())}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.deleteChatButton}
            onPress={(e) => {
              e.stopPropagation();
              handleDeleteSession(session.id);
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="trash" size={16} color={Colors.text.tertiary} />
          </TouchableOpacity>
        </View>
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
              console.log('🔘 [AI Helper] History button clicked, reloading conversations...');
              setSearchQuery(''); // Ensure search query is cleared
              loadConversations(); // Reload conversations when opening history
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
        contentContainerStyle={styles.messagesContainer}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={renderTypingIndicator}
        ListFooterComponentStyle={styles.listFooter}
        keyboardShouldPersistTaps="handled"
        maintainVisibleContentPosition={{
          minIndexForVisible: 0,
          autoscrollToTopThreshold: 10,
        }}
      />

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
            <TouchableWithoutFeedback onPress={() => {}}>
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
                      console.log('✍️ [AI Helper] Search input changed:', { value: text, trimmed: text.trim() });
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
                <TouchableOpacity
                  style={styles.newChatButtonBig}
                  onPress={handleNewChat}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add" size={24} color={Colors.primary} />
                  <Text style={styles.newChatButtonText}>Start New Chat</Text>
                </TouchableOpacity>

                {/* Chat List */}
                <ScrollView
                  style={styles.chatList}
                  showsVerticalScrollIndicator={false}
                >
                  {isLoadingConversations ? (
                    <View style={styles.emptyHistory}>
                      <Ionicons name="hourglass-outline" size={64} color={Colors.text.tertiary} />
                      <Text style={styles.emptyHistoryText}>Loading chats...</Text>
                    </View>
                  ) : filteredSessions.length === 0 ? (
                    <View style={styles.emptyHistory}>
                      <Ionicons name="chatbubbles-outline" size={64} color={Colors.text.tertiary} />
                      <Text style={styles.emptyHistoryText}>No chats found</Text>
                      <Text style={styles.emptyHistorySubtext}>
                        {searchQuery ? 'Try a different search term' : 'Start a new chat to begin!'}
                      </Text>
                      <Text style={styles.debugInfo}>
                        DEBUG: {conversations.length} total conversations, {filteredSessions.length} filtered
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.chatListContainer}>
                      {(() => {
                        console.log('🎨 [AI Helper] Rendering', filteredSessions.length, 'conversations');
                        return null;
                      })()}
                      {filteredSessions.map(renderChatSession)}
                    </View>
                  )}
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: Colors.text.primary,
    lineHeight: 24,
  },
  aiMessageTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
    lineHeight: 20,
  },
  aiMessageHighlight: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  aiMessageNumber: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '700',
  },
  aiMessageStep: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.secondary,
    fontWeight: '600',
  },
  aiMessageWarning: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.warning,
    fontWeight: '600',
  },
  aiMessageInfo: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    maxHeight: '80%',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  historyTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    paddingVertical: Spacing.sm,
  },
  clearSearchButton: {
    padding: Spacing.xs,
  },
  newChatButtonBig: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.lg,
    marginHorizontal: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.medium,
  },
  newChatButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  chatList: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  chatListContainer: {
    gap: Spacing.md,
  },
  chatSessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  chatSessionContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  modeIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  chatSessionInfo: {
    flex: 1,
  },
  chatSessionTitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  chatSessionLastMessage: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  chatSessionMeta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.tertiary,
  },
  deleteChatButton: {
    padding: Spacing.sm,
  },
  emptyHistory: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  emptyHistoryText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  emptyHistorySubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  debugInfo: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: Colors.text.tertiary,
    textAlign: 'center',
    marginTop: Spacing.md,
    opacity: 0.7,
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
    fontFamily: 'PlayfairDisplay_700Bold',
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  uploadDescription: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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