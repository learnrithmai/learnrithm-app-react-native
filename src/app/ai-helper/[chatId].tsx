/**
 * Individual Chat Session Page
 *
 * Shows a specific chat session with:
 * - Full message history
 * - Continue conversation
 * - Mode-specific AI responses
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  FlatList,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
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

// Types
type ChatMode = 'study' | 'homework';
type MessageSender = 'user' | 'ai';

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

// Mock Data for Specific Chat Session
const mockChatMessages: Message[] = [
  {
    id: 'msg-1',
    sender: 'user',
    content: 'Can you help me understand photosynthesis?',
    timestamp: '2026-04-09T16:45:00Z',
  },
  {
    id: 'msg-2',
    sender: 'ai',
    content: 'I\'d love to help you understand photosynthesis! It\'s one of the most important processes on Earth.\n\nPhotosynthesis is how plants make their own food using sunlight. Here\'s a simple breakdown:\n\n**What plants need:**\n- Sunlight (energy)\n- Water and carbon dioxide (ingredients)\n- Chlorophyll (the green pigment that captures sunlight)\n\n**The basic equation:**\nSunlight + Water + CO₂ → Glucose + Oxygen\n\n**Why it matters:**\nPlants use this glucose for energy, and they release oxygen which we breathe! It\'s nature\'s perfect cycle.\n\nWould you like me to explain any specific part in more detail?',
    timestamp: '2026-04-09T16:45:30Z',
  },
  {
    id: 'msg-3',
    sender: 'user',
    content: 'Can you explain light reactions?',
    timestamp: '2026-04-09T16:48:00Z',
  },
  {
    id: 'msg-4',
    sender: 'ai',
    content: 'Great question! Light reactions are the first stage of photosynthesis. Let me break this down:\n\n**Where it happens:**\nIn the thylakoid membranes of chloroplasts\n\n**What happens:**\n1. Sunlight hits chlorophyll molecules\n2. Energy excites electrons\n3. Water molecules split (photolysis)\n4. Oxygen is released as a byproduct\n5. ATP and NADPH are produced (energy carriers)\n\n**Key products:**\n- Oxygen (released into air)\n- ATP and NADPH (used in dark reactions)\n\nThink of it like a solar panel converting sunlight into battery energy!\n\nDoes this help clarify the light reactions for you?',
    timestamp: '2026-04-09T16:48:45Z',
  },
  {
    id: 'msg-5',
    sender: 'user',
    content: 'That makes so much sense! Thank you!',
    timestamp: '2026-04-09T16:52:00Z',
  },
];

export default function ChatSession() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { chatId: _chatId } = useLocalSearchParams();

  // State
  const [messages, setMessages] = useState<Message[]>(mockChatMessages);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<any>(null);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const [_mode, _setMode] = useState<ChatMode>('study');

  // Refs
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    // Scroll to bottom when messages load
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 300);
  }, []);

  const handleSend = async () => {
    if (!inputText.trim() && !uploadedFile) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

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

    setIsTyping(true);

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
        ? `I've analyzed your file "${file.name}". Let me help you understand this material better. This looks like it covers some interesting concepts! What specific parts would you like me to explain in detail?`
        : `Excellent question! Let me break this down into simple, easy-to-understand parts. This concept builds on what you&apos;ve already learned, so you&apos;re making great progress! Would you like me to give you some practice examples or explain any particular aspect?`;
    } else {
      return file
        ? `I can help you solve the problems in "${file.name}". Let me work through them systematically, showing you each step clearly. This way you'll understand not just the answers, but the method too. Which problem would you like to start with?`
        : `I'll help you solve this step by step. Let me show you exactly how to approach this type of problem. Once you understand the method, you'll be able to solve similar ones on your own. Let's break it down:`;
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
      }
    } catch (error) {
      console.error('Error picking file:', error);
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

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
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

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.sender === 'user';

    return (
      <View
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
              <Text style={styles.aiMessageText}>{item.content}</Text>
            </View>
            <Text style={styles.messageTime}>{getTimeAgo(item.timestamp)}</Text>
          </>
        )}
      </View>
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
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.6}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Chat Session</Text>

        <View style={styles.headerSpacer} />
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messagesContainer}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={renderTypingIndicator}
        ListFooterComponentStyle={styles.listFooter}
      />

      {/* Input Area */}
      <View style={[styles.inputArea, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={styles.uploadButton}
          onPress={handleFileUpload}
          activeOpacity={0.6}
        >
          {uploadedFile ? (
            <View style={styles.uploadedFileBadge}>
              <Ionicons name="checkmark" size={12} color="#FFFFFF" />
            </View>
          ) : (
            <Ionicons name="attach" size={20} color={Colors.primary} />
          )}
        </TouchableOpacity>

        <View style={styles.inputContainer}>
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder="Continue the conversation..."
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
              <Ionicons name="close-circle" size={20} color={Colors.text.tertiary} />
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
          <Ionicons name="send" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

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
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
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
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 44,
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
    fontSize: 16,
    color: Colors.text.primary,
    lineHeight: 22,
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
    backgroundColor: Colors.primary + '20',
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
    paddingTop: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    gap: Spacing.sm,
  },
  uploadButton: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.primary + '15',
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
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.md,
    minHeight: 56,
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
    width: 56,
    height: 56,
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
    backgroundColor: Colors.primary + '15',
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
});