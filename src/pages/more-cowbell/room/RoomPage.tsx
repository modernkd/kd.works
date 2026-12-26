import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { soundMap, emojis } from '../../../lib/soundMap';
import { addMessage } from '../../../utils/messageUtils';
import { MetaTags } from '../../../hooks/useMetaTags';
import { PartySocket } from 'partysocket';
import { Howl } from 'howler';

// Play cowbell sound when entering the room
const playCowbellSound = () => {
  const sound = new Howl({
    src: ['/sounds/gotta-have-more-cowbell.mp3'],
    volume: 0.2,
  });
  sound.play();
};

import SignInForm from '../../../components/modals/SignInForm';
import ConnectingScreen from '../../../components/modals/ConnectingScreen';
import Message from '../../../components/cowbell/Message';
import RoomHeader from '../../../components/cowbell/RoomHeader';
import EmojiSoundBoard from '../../../components/cowbell/EmojiSoundBoard';
import CustomSoundModal from '../../../components/modals/CustomSoundModal';
import ManageCustomSoundsModal from '../../../components/modals/ManageCustomSoundsModal';
import styles from './RoomPage.module.css';

interface User {
  id: string;
  name: string;
}

interface Message {
  type: string;
  user?: User;
  users?: User[];
  clips?: Record<string, string>;
  emoji?: string;
  sound?: string;
}

interface AppMessage {
  id: string;
  text: string;
  type: 'join' | 'leave' | 'sound' | 'custom';
}

export interface RoomPageProps {
  roomOverride?: string;
  onSocketMessage?: (message: Message) => void;
  onSocketSend?: (message: string) => void;
}

export default function RoomPage({ roomOverride, onSocketMessage, onSocketSend }: RoomPageProps = {}) {
  const { room: paramRoom } = useParams<{ room: string }>();
  const room = roomOverride || paramRoom;
  const { t } = useTranslation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!roomOverride && !room) {
      navigate('/more-cowbell');
    }
  }, [room, roomOverride, navigate]);

  // Play cowbell sound when component mounts (user enters room)
  useEffect(() => {
    if (room && !roomOverride) {
      playCowbellSound();
    }
  }, [room, roomOverride]);

  const [nickname, setNickname] = useState(() => {
    if (roomOverride) return 'Storybook User';
    return typeof localStorage !== 'undefined' ? localStorage.getItem('nickname') || '' : '';
  });
  const [isSignedIn, setIsSignedIn] = useState(() => {
    if (roomOverride) return true;
    return typeof localStorage !== 'undefined' ? Boolean(localStorage.getItem('nickname')) : false;
  });
  const [isConnected, setIsConnected] = useState(!!roomOverride);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [users, setUsers] = useState<User[]>(roomOverride ? [{ id: 'storybook-user', name: 'Storybook User' }] : []);
  const [messages, setMessages] = useState<AppMessage[]>([]);
  const [customSounds, setCustomSounds] = useState<Record<string, string>>(() => {
    if (!room || typeof localStorage === 'undefined') return {};
    const saved = localStorage.getItem(`customSounds_${room}`);
    if (!saved) return {};
    try {
      return JSON.parse(saved);
    } catch {
      return {};
    }
  });
  const [selectedEmoji, setSelectedEmoji] = useState<string>('');
  const [showModal, setShowModal] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showManageModal, setShowManageModal] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const socketRef = useRef<PartySocket | null>(null);

  const playSound = useCallback((soundFile: string) => {
    const src = soundFile.startsWith('data:') ? [soundFile] : [`/sounds/${soundFile}`];
    const sound = new Howl({
      src,
      volume: 0.5,
    });
    sound.play();
  }, []);

  const handleMessage = useCallback(
    (message: Message) => {
      if (message.type === 'roomSounds') {
        setCustomSounds(message.clips ?? {});
      } else if (message.type === 'saveFailed') {
        addMessage(setMessages, t('saveFailed'), 'custom');
      } else if (message.type === 'roomFull') {
        addMessage(setMessages, t('roomFull'), 'custom');
      } else if (message.type === 'usersList') {
        setUsers(message.users || []);
      } else if (message.type === 'userJoined') {
        if (!message.user) return;
        const joinedUser = message.user;
        setUsers((prev) => (prev.some((u) => u.id === joinedUser.id) ? prev : [...prev, joinedUser]));
        addMessage(setMessages, t('userJoinedRoom', { name: joinedUser.name || 'Someone' }), 'join');
      } else if (message.type === 'userLeft') {
        if (!message.user) return;
        const leftUser = message.user;
        setUsers((prev) => prev.filter((u) => u.id !== leftUser.id));
        addMessage(setMessages, t('userLeftRoom', { name: leftUser.name || 'Someone' }), 'leave');
      } else if (message.type === 'soundPlayed') {
        playSound(message.sound!);
        addMessage(
          setMessages,
          t('userPlayedSound', {
            name: message.user?.name || 'Someone',
            emoji: message.emoji,
          }),
          'sound'
        );
      } else if (message.type === 'customSoundAdded') {
        setCustomSounds((prev) => ({
          ...prev,
          [message.emoji!]: message.sound!,
        }));
        if (message.user) {
          addMessage(
            setMessages,
            t('userAddedCustomSound', {
              name: message.user!.name,
              emoji: message.emoji,
            }),
            'custom'
          );
        }
      } else if (message.type === 'customSoundDeleted') {
        const emoji = message.emoji!;
        setCustomSounds((prev) => {
          const newSounds = { ...prev };
          delete newSounds[emoji];
          return newSounds;
        });
        addMessage(setMessages, t('customSoundDeleted', { emoji }), 'custom');
      } else if (message.type === 'customSoundUpdated') {
        setCustomSounds((prev) => ({
          ...prev,
          [message.emoji!]: message.sound!,
        }));
        if (message.user) {
          addMessage(
            setMessages,
            t('userUpdatedCustomSound', {
              name: message.user!.name,
              emoji: message.emoji,
            }),
            'custom'
          );
        }
      }
    },
    [t, playSound]
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (isSignedIn && room && nickname.trim() && !roomOverride) {
      if (isOnline) {
        // Online: connect to PartyServer
        if (socketRef.current) {
          socketRef.current.close();
        }

        const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        const socket = new PartySocket({
          host: isLocalhost ? `${window.location.hostname}:54300` : 'more-cowbell.kevin.workers.dev',
          party: 'room',
          room: encodeURIComponent(room),
        });

        socket.addEventListener('open', () => {
          setIsConnected(true);
          socket.send(JSON.stringify({ type: 'join', name: nickname }));
          onSocketSend?.(JSON.stringify({ type: 'join', name: nickname }));
        });

        socket.addEventListener('message', (event: MessageEvent) => {
          try {
            const message: Message = JSON.parse(event.data);
            handleMessage(message);
            onSocketMessage?.(message);
          } catch {
            /* Ignore malformed frames from peer or proxy. */
          }
        });

        socket.addEventListener('close', () => {
          setIsConnected(false);
        });

        socketRef.current = socket;
        return () => {
          socketRef.current = null;
          socket.close();
        };
      } else {
        addMessage(setMessages, t('offlineModeMessage'), 'join');
      }
    }
  }, [isSignedIn, room, nickname, handleMessage, isOnline, t, roomOverride, onSocketSend, onSocketMessage]);

  useEffect(() => {
    const timers = messages.map((msg) => {
      const timer = setTimeout(() => {
        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      }, 4000);
      return timer;
    });
    return () => timers.forEach(clearTimeout);
  }, [messages]);

  const handleSignIn = () => {
    if (nickname.trim()) {
      localStorage.setItem('nickname', nickname);
      setIsSignedIn(true);
    }
  };

  const handleEmojiClick = (emoji: string) => {
    const sound = customSounds[emoji] || soundMap[emoji];
    if (sound) {
      if (!isOnline || !socketRef.current) {
        // Play locally only when offline
        playSound(sound);
      }
      if (isOnline && socketRef.current) {
        // Send to server if online
        socketRef.current.send(
          JSON.stringify({
            type: 'sound',
            emoji,
          })
        );
      } else {
        // Offline: show local message
        addMessage(setMessages, t('playedSoundOffline', { emoji }), 'sound');
      }
    }
  };

  const onEmojiSelect = (emojiObject: { emoji: string }) => {
    setSelectedEmoji(emojiObject.emoji);
  };

  const handleUploadSubmit = () => {
    if (selectedEmoji && selectedFile) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        if (!isOnline || !socketRef.current)
          setCustomSounds((prev) => {
            const newSounds = { ...prev, [selectedEmoji]: dataUrl };
            try {
              localStorage.setItem(`customSounds_${room}`, JSON.stringify(newSounds));
            } catch {
              /* Keep in-memory playback when storage is full. */
            }
            return newSounds;
          });
        if (isOnline && socketRef.current) {
          // Send to server if online
          socketRef.current.send(
            JSON.stringify({
              type: isEditing ? 'editCustomSound' : 'addCustomSound',
              emoji: selectedEmoji,
              sound: dataUrl,
            })
          );
        } else {
          // Offline: show local message
          addMessage(
            setMessages,
            t(isEditing ? 'customSoundUpdatedOffline' : 'customSoundAddedOffline', { emoji: selectedEmoji }),
            'custom'
          );
        }
        closeModal();
      };
      reader.readAsDataURL(selectedFile);
    }
  };

  const openModal = () => {
    closeManageModal();
    setShowModal(true);
    setSelectedEmoji('');
    setSelectedFile(null);
    setIsEditing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const closeModal = () => {
    closeManageModal();
    setShowModal(false);
    setSelectedEmoji('');
    setSelectedFile(null);
    setIsEditing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const openManageModal = () => {
    setShowManageModal(true);
  };

  const closeManageModal = () => {
    setShowManageModal(false);
  };

  const handleDelete = (emoji: string) => {
    if (!isOnline || !socketRef.current)
      setCustomSounds((prev) => {
        const newSounds = { ...prev };
        delete newSounds[emoji];
        try {
          localStorage.setItem(`customSounds_${room}`, JSON.stringify(newSounds));
        } catch {
          /* Keep in-memory playback when storage is full. */
        }
        return newSounds;
      });
    if (isOnline && socketRef.current) {
      // Send to server if online
      socketRef.current.send(
        JSON.stringify({
          type: 'deleteCustomSound',
          emoji,
        })
      );
    } else {
      // Offline: show local message
      addMessage(setMessages, t('customSoundDeletedOffline', { emoji }), 'custom');
    }
    closeManageModal();
  };

  const handleEdit = (emoji: string) => {
    setSelectedEmoji(emoji);
    setIsEditing(true);
    setShowModal(true);
    closeManageModal();
  };
  if (!room) {
    return null;
  }

  if (!isSignedIn) {
    return <SignInForm room={room} nickname={nickname} setNickname={setNickname} onSignIn={handleSignIn} />;
  }

  if (!isConnected && isOnline) {
    return <ConnectingScreen room={room} nickname={nickname} />;
  }

  return (
    <>
      {roomOverride ? null : (
        <MetaTags
          title={`Room: ${room}`}
          description="Real-time collaborative emoji sound board. Play sounds together with others in this room using PartyServer."
          image="/room-screenshot.webp"
          url={`/more-cowbell/room/${encodeURIComponent(room)}`}
        />
      )}
      <div className={styles.main}>
        <div className={styles.container}>
          <div className={styles.messages}>
            {messages
              .slice(-5)
              .reverse()
              .map((msg) => (
                <Message key={msg.id} text={msg.text} type={msg.type} />
              ))}
          </div>

          <RoomHeader room={room || ''} nickname={nickname} users={users} isOnline={isOnline} />

          <EmojiSoundBoard
            emojis={emojis}
            customSounds={customSounds}
            onEmojiClick={handleEmojiClick}
            onManageClick={openManageModal}
            filterFoodEmojis={true}
          />
        </div>
      </div>

      <CustomSoundModal
        isOpen={showModal}
        isEditing={isEditing}
        selectedEmoji={selectedEmoji}
        selectedFile={selectedFile}
        onClose={closeModal}
        onEmojiSelect={onEmojiSelect}
        onFileChange={setSelectedFile}
        onSubmit={handleUploadSubmit}
      />

      <ManageCustomSoundsModal
        isOpen={showManageModal}
        customSounds={customSounds}
        onClose={closeManageModal}
        onAddClick={openModal}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </>
  );
}
