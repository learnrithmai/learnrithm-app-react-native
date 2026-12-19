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
  ActivityIndicator,
 Alert, Pressable } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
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
import { haptic } from '@/lib/haptics';
import * as DocumentPicker from 'expo-document-picker';
import chatService, { ChatMessage } from '@/lib/api/chatService';
import { scanNotesToFile, NO_TEXT_MESSAGE, imageFileToNotesFile, NO_IMAGE_TEXT_MESSAGE } from '@/lib/scan';
import { TpcMessage } from '@/components/ChatAdBanner';
import RefreshAdBank from '@/components/RefreshAdBank';
import { AD_ZONES } from '@/components/chatAdHtml';
import { useChatAdMessages } from '@/hooks/useChatAdMessages';

// Ad bar context BEFORE the learner has sent anything — a stable
// module-level constant. Once they send a message the bar gets the real
// last few turns instead (useChatAdMessages), refreshed at most every 30s.
const CHAT_AD_MESSAGES: TpcMessage[] = [
  { role: 'user', content: 'user is chatting with the AI helper' },
];

// Types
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

// Mock Data for Specific Chat Session (will be replaced with API data)
const mockChatMessages: Message[] = [];

export default function ChatSession() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { chatId } = useLocalSearchParams();

  // State
  const [messages, setMessages] = useState<Message[]>([]);
  // Real conversation turns for the ad bar (throttled; see the hook).
  const adMessages = useChatAdMessages(messages, CHAT_AD_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<any>(null);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Refs
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    // Load conversation messages
    loadConversation();
  }, [chatId]);

  useEffect(() => {
    // Scroll to bottom when messages load
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 300);
  }, [messages]);

  const loadConversation = async () => {
    if (!chatId || typeof chatId !== 'string') return;

    try {
      setIsLoading(true);
      const conversation = await chatService.getConversation(chatId);


      // Convert backend messages to frontend format
      const frontendMessages: Message[] = conversation.messages.map((msg: any) => ({
        id: msg.id,
        sender: msg.role === 'user' ? 'user' : 'ai',
        content: msg.content,
        timestamp: msg.timestamp,
      }));

      setMessages(frontendMessages);
    } catch (error) {
      console.error('❌ [Chat Session] Failed to load conversation:', error);
      Alert.alert('Error', 'Failed to load conversation. Please make sure you are logged in.');
    } finally {
      setIsLoading(false);
    }
  };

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
        console.error('File upload error:', error);
        Alert.alert('Error', 'Failed to process file. Please try again.');
        setIsTyping(false);
        return;
      }
    }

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
        conversationId: typeof chatId === 'string' ? chatId : undefined,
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
      },
      (error) => {
        // iOS drops the request when the app goes to the background, but the
        // backend still saves Kito's reply (and sends "Kito replied"). Keep
        // "typing" and pull the saved reply instead of showing an error.
        if (isDroppedConnection(error)) {
          recoverReply(typeof chatId === 'string' ? chatId : '', sentTextForRecovery).then((r) => {
            setIsTyping(false);
            if (r) setMessages(r.messages);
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
      }
    } catch (error) {
      console.error('Error picking file:', error);
    }
  };

  /** Camera scan of paper notes → the same attachment slot a picked file uses. */
  const handleScanNotes = async () => {
    haptic.tap();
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

  const handleBack = () => {
    haptic.tap();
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
              <Text style={styles.aiMessageText}>{item.content}</Text>
            </Pressable>
            <CopyButton text={item.content} />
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

      {/* Ad bar — its context is the real conversation (last few turns),
          advanced only when the learner sends a message and at most every
          30s, so a fast exchange does not reload the ad per message. The
          current ad stays up while the next context resolves. */}
      <RefreshAdBank zone={AD_ZONES.helper} messages={adMessages} context="user is chatting with the AI helper" slots={1} />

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
            isTyping && styles.sendButtonDisabled,
          ]}
          onPress={handleSend}
          disabled={(!inputText.trim() && !uploadedFile) || isTyping}
          activeOpacity={0.8}
        >
          {isTyping ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="send" size={20} color="#FFFFFF" />
          )}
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
    fontFamily: 'Urbanist_600SemiBold',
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
    fontSize: 16,
    color: Colors.text.primary,
    lineHeight: 22,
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
    backgroundColor: Colors.primary + '20',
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
    fontFamily: 'Syne_400Regular',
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
    backgroundColor: Colors.primary + '15',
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
});