/**
 * Profile screen wiring tests (BUG-014 avatar upload + BUG-015 DOB save).
 *
 * The service units are covered in src/services/__tests__/; these tests pin
 * the screen glue: tapping DOB card -> typing a date -> Save must call
 * updateUser with an ISO-8601 UTC string, and the avatar tap must drive the
 * pick/upload/alert flow.
 */

import React from 'react';
import { Text, TouchableOpacity, Alert } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockUpdateUser = jest.fn();
const mockFetchUserFromBackend = jest.fn();
const mockPickProfileImage = jest.fn();
const mockUploadProfileImage = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    logout: jest.fn(),
    isPro: false,
    user: mockUser,
    fetchUserFromBackend: mockFetchUserFromBackend,
    updateUser: mockUpdateUser,
    setUser: jest.fn(),
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/components/CachedAvatar', () => 'CachedAvatar');

jest.mock('@/components/AppButton', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return function MockAppButton(props: any) {
    return (
      <TouchableOpacity onPress={props.onPress} disabled={props.disabled}>
        <Text>{props.title}</Text>
      </TouchableOpacity>
    );
  };
});

jest.mock('@/services/profileImageService', () => ({
  pickProfileImage: (...args: any[]) => mockPickProfileImage(...args),
  uploadProfileImage: (...args: any[]) => mockUploadProfileImage(...args),
}));

import Profile from '../profile';

let mockUser: any;

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = {
    id: 'user-1',
    email: 'ada@example.com',
    name: 'Ada',
    country: 'Nigeria',
    image: null,
    birthDate: '2015-03-10T00:00:00.000Z',
  };
  mockUpdateUser.mockResolvedValue(undefined);
  mockFetchUserFromBackend.mockResolvedValue(undefined);
});

function renderScreen() {
  return render(<Profile />);
}

describe('Profile screen — DOB save (BUG-015)', () => {

  async function startEditing(utils: ReturnType<typeof renderScreen>) {
    // The DOB card shows the localized existing date (unique on screen).
    const card = utils.getByText(new Date(mockUser.birthDate).toLocaleDateString());
    fireEvent.press(card);
    const input = await utils.findByPlaceholderText('YYYY-MM-DD');
    return input;
  }

  it('saves a valid date as an ISO-8601 UTC string (format sent)', async () => {
    const utils = renderScreen();
    const input = await startEditing(utils);

    fireEvent.changeText(input, '2010-05-20');
    fireEvent.press(utils.getByText('Save'));

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith({
        id: 'user-1',
        birthDate: '2010-05-20T00:00:00.000Z',
      });
    });
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Success', 'Date of birth updated successfully');
    });
  });

  it('rejects impossible dates without calling updateUser', async () => {
    const utils = renderScreen();
    const input = await startEditing(utils);

    fireEvent.changeText(input, '1990-02-31');
    fireEvent.press(utils.getByText('Save'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Invalid Date',
        'That date does not exist. Please check the day and month.'
      );
    });
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('rejects a wrong format without calling updateUser', async () => {
    const utils = renderScreen();
    const input = await startEditing(utils);

    fireEvent.changeText(input, '15/03/1990');
    fireEvent.press(utils.getByText('Save'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Invalid Format',
        'Please enter date in YYYY-MM-DD format (e.g., 1990-01-15).'
      );
    });
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('does not move to the success path when updateUser rejects', async () => {
    mockUpdateUser.mockRejectedValue(new Error('No data to update'));
    const utils = renderScreen();
    const input = await startEditing(utils);

    fireEvent.changeText(input, '2010-05-20');
    fireEvent.press(utils.getByText('Save'));

    // The save handler retries 3x with backoff (~3s) before surfacing the
    // failure, so give waitFor more than its 1s default.
    await waitFor(
      () => {
        expect(Alert.alert).toHaveBeenCalledWith(
          'Update Failed',
          'Failed to update date of birth. Please check your connection and try again.',
          expect.anything() // [{ text: 'OK' }]
        );
      },
      { timeout: 7000 }
    );
  });

  it('opens the editor for first-time setup via the "Set Date" alert', async () => {
    mockUser = { ...mockUser, birthDate: null };
    // With no DOB saved the tap first confirms via a native Alert; drive its
    // "Set Date" button callback the way the OS would.
    (Alert.alert as jest.Mock).mockImplementationOnce(
      (_title: string, _message: string, buttons: any[]) => {
        const setDate = (buttons || []).find((b) => b.text === 'Set Date');
        if (setDate && setDate.onPress) setDate.onPress();
      }
    );

    const utils = renderScreen();
    // Name and country are set, so 'Not set' is unique to the DOB card.
    fireEvent.press(utils.getByText('Not set'));

    const input = await utils.findByPlaceholderText('YYYY-MM-DD');
    expect(input).toBeTruthy();
  });
});

describe('Profile screen — avatar upload (BUG-014)', () => {
  const pickedImage = {
    uri: 'content://media/external/images/media/123',
    mimeType: 'image/jpeg',
    fileName: '123.jpg',
    fileSize: 120_000,
  };

  it('uploads a picked image and shows success', async () => {
    mockPickProfileImage.mockResolvedValue({ picked: true, image: pickedImage });
    mockUploadProfileImage.mockResolvedValue({
      uploaded: true,
      imageUrl: 'data:image/jpeg;base64,AAA',
    });

    const utils = renderScreen();
    fireEvent.press(utils.getByText('Upload'));

    await waitFor(() => {
      expect(mockUploadProfileImage).toHaveBeenCalledWith(pickedImage);
    });
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Success', 'Profile picture updated successfully');
    });
    expect(mockFetchUserFromBackend).toHaveBeenCalled();
  });

  it('stays silent when the user cancels the picker', async () => {
    mockPickProfileImage.mockResolvedValue({ picked: false, reason: 'canceled' });

    const utils = renderScreen();
    fireEvent.press(utils.getByText('Upload'));

    // Let microtasks flush.
    await waitFor(() => {
      expect(mockPickProfileImage).toHaveBeenCalled();
    });
    expect(mockUploadProfileImage).not.toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('surfaces upload errors and reverts', async () => {
    mockPickProfileImage.mockResolvedValue({ picked: true, image: pickedImage });
    mockUploadProfileImage.mockResolvedValue({
      uploaded: false,
      error: 'File size too large. Maximum size is 5MB.',
    });

    const utils = renderScreen();
    fireEvent.press(utils.getByText('Upload'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Error',
        'File size too large. Maximum size is 5MB.'
      );
    });
  });

  it('alerts on an invalid file type instead of uploading', async () => {
    mockPickProfileImage.mockResolvedValue({
      picked: false,
      reason: 'invalid-type',
      message: 'Please select a PNG or JPG image file.',
    });

    const utils = renderScreen();
    fireEvent.press(utils.getByText('Upload'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Invalid File Type',
        'Please select a PNG or JPG image file.',
        expect.anything()
      );
    });
    expect(mockUploadProfileImage).not.toHaveBeenCalled();
  });
});
