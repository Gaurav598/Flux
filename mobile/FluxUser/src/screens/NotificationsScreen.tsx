import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import api from '../config/api';
import {Bell, ArrowLeft, CheckCircle2, Info, Inbox} from 'lucide-react-native';
import {ThemeColors} from '../theme';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import CardGradient from '../components/CardGradient';
import {
  AnimatedPressable,
  FadeSlideIn,
  PulseDot,
} from '../components/MotionPrimitives';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  createdAt: string;
}

const NotificationsScreen = ({navigation}: any) => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const response = await api.get('/notifications');
      setNotifications(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.log('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const markAsRead = async (id: string) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => (n.id === id ? {...n, read: true} : n)),
      );
    } catch (error) {
      console.log('Error marking notification as read:', error);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'RIDE_ACCEPTED':
        return {icon: CheckCircle2, color: colors.success};
      case 'RIDER_ARRIVED':
        return {icon: Bell, color: colors.accent};
      default:
        return {icon: Info, color: colors.info};
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const renderNotification = ({
    item,
    index,
  }: {
    item: Notification;
    index: number;
  }) => {
    const {icon: Icon, color} = getIcon(item.type);
    return (
      <FadeSlideIn delay={Math.min(index * 45, 280)}>
        <AnimatedPressable
          style={[styles.notifCard, !item.read && styles.notifUnread]}
          onPress={() => markAsRead(item.id)}>
          <CardGradient
            radius={24}
            from={item.read ? '#141722' : '#1E2334'}
            to="#0D1018"
            glow={item.read ? undefined : colors.accent}
            borderOpacity={item.read ? 0.14 : 0.42}
          />
          {!item.read && <View style={styles.unreadAccentBar} />}
          <View style={[styles.iconContainer, {backgroundColor: `${color}1C`}]}>
            <Icon size={20} color={color} strokeWidth={2.5} />
          </View>

          <View style={styles.notifContent}>
            <View style={styles.notifHeader}>
              <Text style={[styles.notifTitle, !item.read && styles.fontBlack]}>
                {item.title}
              </Text>
              {!item.read && <PulseDot color={colors.accent} size={8} />}
            </View>
            <Text style={styles.notifMessage} numberOfLines={2}>
              {item.message}
            </Text>
            <Text style={styles.notifTime}>
              {new Date(item.createdAt).toLocaleDateString(undefined, {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        </AnimatedPressable>
      </FadeSlideIn>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home'))}
          style={styles.backButton}>
          <ArrowLeft size={22} color={colors.text} strokeWidth={2.5} />
        </TouchableOpacity>
        <View style={{flex: 1}}>
          <Text style={styles.headerTitle}>Notifications</Text>
          <Text style={styles.headerSubtitle}>
            {unreadCount > 0
              ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
              : 'All caught up on your rides'}
          </Text>
        </View>
      </View>

      <FlatList
        data={notifications}
        renderItem={renderNotification}
        keyExtractor={item => String(item.id)}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={fetchNotifications}
            tintColor={colors.accent}
          />
        }
        ListEmptyComponent={
          <FadeSlideIn delay={60} style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <CardGradient
                radius={40}
                from="#1C2133"
                to="#0D1018"
                glow={colors.accent}
                borderOpacity={0.22}
              />
              <Inbox size={54} color={colors.accent} strokeWidth={1.6} />
            </View>
            <Text style={styles.emptyTitle}>No updates yet</Text>
            <Text style={styles.emptySubtitle}>
              Live bids, captain arrivals, and trip receipts will show up here.
            </Text>
          </FadeSlideIn>
        }
        contentContainerStyle={styles.listContent}
      />
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  header: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1.1,
    marginTop: 2,
  },
  listContent: {padding: 18, paddingBottom: 40},
  notifCard: {
    flexDirection: 'row',
    padding: 16,
    marginBottom: 12,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    position: 'relative',
  },
  notifUnread: {},
  unreadAccentBar: {
    position: 'absolute',
    left: 0,
    top: 14,
    bottom: 14,
    width: 3.5,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: colors.accent,
  },
  iconContainer: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  notifContent: {flex: 1},
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  notifTitle: {
    fontSize: 15,
    flex: 1,
    paddingRight: 8,
    fontWeight: '700',
    color: colors.textSub,
  },
  fontBlack: {fontWeight: '900', color: colors.text},
  notifMessage: {
    fontSize: 13.5,
    fontWeight: '500',
    color: colors.textSub,
    lineHeight: 19,
    marginBottom: 8,
  },
  notifTime: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.textMute,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 90,
    paddingHorizontal: 36,
  },
  emptyIconContainer: {
    backgroundColor: 'transparent',
    overflow: 'hidden',
    padding: 34,
    borderRadius: 40,
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textMute,
    textAlign: 'center',
    fontWeight: '500',
    lineHeight: 20,
  },
});;

export default NotificationsScreen;
