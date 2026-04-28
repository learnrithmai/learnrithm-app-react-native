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
import Logo from '@/components/Logo';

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

// Mock Data - Chat Sessions
const mockChatSessions: ChatSession[] = [
  {
    id: 'chat-1',
    title: 'Algebra homework help',
    mode: 'homework',
    createdAt: '2026-04-10T14:30:00Z',
    messageCount: 8,
    lastMessage: 'Thanks for explaining the quadratic formula!',
  },
  {
    id: 'chat-2',
    title: 'Photosynthesis explanation',
    mode: 'study',
    createdAt: '2026-04-09T16:45:00Z',
    messageCount: 12,
    lastMessage: 'Can you explain light reactions?',
  },
  {
    id: 'chat-3',
    title: 'History essay outline',
    mode: 'homework',
    createdAt: '2026-04-08T10:15:00Z',
    messageCount: 15,
    lastMessage: 'Perfect structure for my essay!',
  },
  {
    id: 'chat-4',
    title: 'Physics concepts',
    mode: 'study',
    createdAt: '2026-04-07T09:20:00Z',
    messageCount: 6,
    lastMessage: 'Now I understand Newton\'s laws!',
  },
];

// Mock Data - Sample Messages for Active Chat
const sampleMessages: Message[] = [
  {
    id: 'msg-1',
    sender: 'user',
    content: 'Can you help me solve this algebra problem?',
    timestamp: '2026-04-10T14:30:00Z',
  },
  {
    id: 'msg-2',
    sender: 'ai',
    content: 'Of course! I\'d be happy to help you with your algebra problem. Please share the specific equation or problem you\'re working on, and I\'ll walk you through it step by step.',
    timestamp: '2026-04-10T14:30:15Z',
  },
  {
    id: 'msg-3',
    sender: 'user',
    content: 'It\'s: 2x + 5 = 15',
    timestamp: '2026-04-10T14:31:00Z',
  },
  {
    id: 'msg-4',
    sender: 'ai',
    content: 'Great! Let me help you solve this step by step:\n\nStep 1: Start with the equation\n2x + 5 = 15\n\nStep 2: Subtract 5 from both sides\n2x = 10\n\nStep 3: Divide both sides by 2\nx = 5\n\nSo the answer is x = 5! This means that when you replace x with 5, the equation is true: 2(5) + 5 = 15.',
    timestamp: '2026-04-10T14:31:30Z',
  },
  {
    id: 'msg-5',
    sender: 'user',
    content: 'Thanks for explaining the quadratic formula!',
    timestamp: '2026-04-10T14:35:00Z',
  },
];

export default function AIHelper() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Chat State
  const [mode, setMode] = useState<ChatMode>('study');
  const [messages, setMessages] = useState<Message[]>(sampleMessages);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<any>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [showModeBanner, setShowModeBanner] = useState(true);

  // Refs
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);

  // Filter chat sessions based on search
  const filteredSessions = mockChatSessions.filter((session) =>
    session.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    session.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
  );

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

  const handleModeChange = (newMode: ChatMode) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setMode(newMode);
    setShowModeBanner(true); // Show banner when mode changes
  };

  const handleSend = async () => {
    if (!inputText.trim() && !uploadedFile) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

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

    // Simulate AI typing
    setIsTyping(true);

    // Simulate AI response
    setTimeout(() => {
      setIsTyping(false);
      const aiResponse: Message = {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        content: getAIResponse(inputText, mode, uploadedFile),
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiResponse]);
    }, 2000);
  };

  const getAIResponse = (userMessage: string, currentMode: ChatMode, file?: any): string => {
    if (currentMode === 'study') {
      return file
        ? `📁 **File Analysis Complete!**\n\nI've analyzed your file "${file.name}". Here's what I found:\n\n📌 **Key Points:**\n• Main topics and concepts\n• Important definitions\n• Study suggestions\n\n**What would you like me to explain further?**`
        : `🌟 **Great Question!**\n\nLet me break this down into simple steps for you:\n\n1️⃣ **Understanding**\n   I'll explain the main idea first\n2️⃣ **Examples**\n   Then show you how it applies\n\n3️⃣ **Practice**\n   Give you some examples to try\n\n**Ready to start?** Choose a topic and I'll help you learn it step by step!`;
    } else {
      // Homework mode
      return file
        ? `📋 **Homework Help Ready!**\n\nI can help you solve each problem from "${file.name}"\n\n**How I'll help:**\n✓ **Step-by-Step Solutions**\n✓ **Clear Explanations**\n✓ **Checking Your Work**\n\n**Let's start with the first problem!**\n\n**Pro tip:** Take your time and work through each problem carefully. I'll make sure you understand each step before moving to the next one.`
        : `✏️ **Let's Solve This Together!**\n\nI'll guide you through this problem:\n\n📝 **Understanding the Problem**\n   First, let me make sure we understand what's being asked\n\n🔢 **Step-by-Step Solution**\n   I'll show you exactly what to do for each step\n\n🎯 **Checking Your Answer**\n   We can review together and see if there are any mistakes\n\n**Need Help?**\n   Let me know if any step is confusing!`;
    }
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

  const handleNewChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setMessages([]);
    setInputText('');
    setShowHistory(false);
    setSearchQuery('');
    inputRef.current?.focus();
  };

  const handleOpenSession = (sessionId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowHistory(false);
    // In real app, would load specific chat
    router.push(`/ai-helper/${sessionId}`);
  };

  const handleDeleteSession = (sessionId: string) => {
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
          onPress: () => {
            // In real app, would delete from backend
            Alert.alert('Chat Deleted');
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

  const renderChatSession = (session: ChatSession) => (
    <TouchableOpacity
      key={session.id}
      style={styles.chatSessionCard}
      onPress={() => handleOpenSession(session.id)}
      activeOpacity={0.7}
    >
      <View style={styles.chatSessionContent}>
        <View style={[
          styles.modeIcon,
          { backgroundColor: session.mode === 'study' ? Colors.primary : Colors.warning }
        ]}>
          <Ionicons
            name={session.mode === 'study' ? 'book' : 'pencil'}
            size={20}
            color="#FFFFFF"
          />
        </View>

        <View style={styles.chatSessionInfo}>
          <Text style={styles.chatSessionTitle} numberOfLines={1}>
            {session.title}
          </Text>
          <Text style={styles.chatSessionLastMessage} numberOfLines={1}>
            {session.lastMessage}
          </Text>
          <Text style={styles.chatSessionMeta}>
            {session.messageCount} messages • {getTimeAgo(session.createdAt)}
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
            onPress={() => setShowHistory(true)}
            activeOpacity={0.6}
          >
            <Ionicons name="time-outline" size={20} color={Colors.text.primary} />
          </TouchableOpacity>
        </View>

        <Logo size={28} variant="small" showWordmark={false} />

        <View style={styles.modeToggle}>
          <TouchableOpacity
            style={[
              styles.modeButton,
              mode === 'study' && styles.modeButtonActive,
            ]}
            onPress={() => handleModeChange('study')}
            activeOpacity={0.8}
          >
            <Ionicons name="book" size={14} color={mode === 'study' ? '#FFFFFF' : Colors.primary} />
            <Text
              style={[
                styles.modeButtonText,
                mode === 'study' && styles.modeButtonTextActive,
              ]}
            >
              Study
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.modeButton,
              mode === 'homework' && styles.modeButtonActive,
            ]}
            onPress={() => handleModeChange('homework')}
            activeOpacity={0.8}
          >
            <Ionicons name="pencil" size={14} color={mode === 'homework' ? '#FFFFFF' : Colors.warning} />
            <Text
              style={[
                styles.modeButtonText,
                mode === 'homework' && styles.modeButtonTextActive,
              ]}
            >
              Work
            </Text>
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

      {/* Mode Description */}
      {showModeBanner && (
        <View style={[
          styles.modeDescription,
          { backgroundColor: mode === 'study' ? Colors.primary + '10' : Colors.warning + '10' }
        ]}>
          <View style={[
            styles.modeIndicator,
            { backgroundColor: mode === 'study' ? Colors.primary : Colors.warning },
          ]}>
            <Ionicons
              name={mode === 'study' ? 'book' : 'pencil'}
              size={32}
              color="#FFFFFF"
            />
          </View>
          <View style={styles.modeDescriptionText}>
            <Text style={styles.modeDescriptionTitle}>
              {mode === 'study' ? '📚 Study Mode' : '✏️ Work Mode'}
            </Text>
            <Text style={styles.modeDescriptionSubtitle}>
              {mode === 'study'
                ? 'I\'ll help you learn and understand new concepts step by step. Perfect for studying and exploring new topics!'
                : 'I\'ll help you solve homework problems with clear explanations. Great for assignments and test prep!'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.dismissBannerButton}
            onPress={() => setShowModeBanner(false)}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={24} color={Colors.text.tertiary} />
          </TouchableOpacity>
        </View>
      )}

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
            placeholder={
              mode === 'study'
                ? 'Ask me to explain anything...'
                : 'Paste your homework problem...'
            }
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
          ]}
          onPress={handleSend}
          disabled={!inputText.trim() && !uploadedFile}
          activeOpacity={0.8}
        >
          <Ionicons name="send" size={16} color="#FFFFFF" />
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
                    onChangeText={setSearchQuery}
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
                  {filteredSessions.length === 0 ? (
                    <View style={styles.emptyHistory}>
                      <Ionicons name="chatbubbles-outline" size={64} color={Colors.text.tertiary} />
                      <Text style={styles.emptyHistoryText}>No chats found</Text>
                      <Text style={styles.emptyHistorySubtext}>
                        {searchQuery ? 'Try a different search term' : 'Start a new chat to begin!'}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.chatListContainer}>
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
  modeToggle: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.xs / 2,
    gap: Spacing.xs / 2,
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
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.xs,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.background.secondary,
    gap: Spacing.xs / 2,
  },
  modeButtonActive: {
    backgroundColor: Colors.primary,
  },
  modeButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  modeButtonTextActive: {
    color: '#FFFFFF',
  },
  newChatButton: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeDescription: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    borderRadius: BorderRadius.xl,
    ...Shadows.medium,
  },
  modeIndicator: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  modeDescriptionText: {
    flex: 1,
  },
  modeDescriptionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  modeDescriptionSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
  },
  dismissBannerButton: {
    padding: Spacing.sm,
    marginLeft: Spacing.sm,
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