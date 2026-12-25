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
import {
  Bell,
  ArrowLeft,
  CheckCircle2,
  Info,
  Inbox,
  MailOpen,
} from 'lucide-react-native';
import {ThemeColors} from '../theme';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import CardGradient from '../components/CardGradient';
import {
  AnimatedPressable,
  FadeSlideIn,
  PulseDot,
} from '../components/MotionPrimitives';

interface Notification {
  id: number;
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

  const markAsRead = async (id: number) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => (n.id === id ? {...n, read: true} : n)),
      );
    } catch (error) {
      console.log('Error marking notification as read:', error);
    }
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({...n, read: true})));
    } catch (error) {
      console.log('Error marking all as read:', error);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'NEW_BOOKING':
        return {icon: Bell, color: colors.accent};
      case 'PAYMENT_RECEIVED':
        return {icon: CheckCircle2, color: colors.success};
      case 'SYSTEM_ALERT':
        return {icon: Info, color: colors.danger};
      default:
        return {icon: Inbox, color: colors.info};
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
          style={styles.notifCard}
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
              <Text style={[styles.notifTitle, !item.read && styles.unreadTitle]}>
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
          style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.text} strokeWidth={2.5} />
        </TouchableOpacity>
        <View style={{flex: 1}}>
          <Text style={styles.headerTitle}>Captain Inbox</Text>
          <Text style={styles.headerSubtitle}>
            {unreadCount > 0
              ? `${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`
              : 'All dispatch alerts read'}
          </Text>
        </View>
        <TouchableOpacity onPress={markAllRead} style={styles.actionBtn}>
          <MailOpen size={20} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={notifications}
        renderItem={renderNotification}
        keyExtractor={item => item.id.toString()}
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
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={styles.emptySubtitle}>
              New ride pings, bid acceptances, and payout alerts will appear
              here when you go online.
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
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
    alignItems: 'center',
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
  actionBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {padding: 18, paddingBottom: 40},
  notifCard: {
    flexDirection: 'row',
    backgroundColor: 'transparent',
    overflow: 'hidden',
    padding: 16,
    borderRadius: 24,
    marginBottom: 12,
    position: 'relative',
  },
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
    fontWeight: '700',
    color: colors.textSub,
    flex: 1,
    paddingRight: 8,
  },
  unreadTitle: {fontWeight: '900', color: colors.text},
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
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 80,
    paddingHorizontal: 36,
  },
  emptyIconContainer: {
    padding: 34,
    borderRadius: 40,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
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
    fontWeight: '500',
    color: colors.textMute,
    textAlign: 'center',
    lineHeight: 20,
  },
});;

export default NotificationsScreen;
