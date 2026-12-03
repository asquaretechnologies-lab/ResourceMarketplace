import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  Modal,
  TextInput,
  StyleSheet,
  Alert,
  Linking,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Booking, UpiPaymentIntent, colors, radii } from '@localbooking/shared';
import { api } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';

export const MyTicketsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { isAuthenticated } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // UPI Modal
  const [upiIntent, setUpiIntent] = useState<UpiPaymentIntent | null>(null);
  const [upiRef, setUpiRef] = useState('');
  const [upiBusy, setUpiBusy] = useState(false);

  // Review Modal
  const [reviewBooking, setReviewBooking] = useState<Booking | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  const loadBookings = async (isRefresh = false) => {
    if (!isAuthenticated) {
      setBookings([]);
      setLoading(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const list = await api.getMyBookings();
      setBookings(list);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to fetch bookings.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadBookings();
    }, [isAuthenticated])
  );

  const handleOpenUpi = async (bookingId: string) => {
    try {
      const intent = await api.getUpiIntent(bookingId);
      setUpiIntent(intent);
      setUpiRef('');
    } catch (err: any) {
      Alert.alert('UPI Error', err?.message || 'Could not generate UPI QR.');
    }
  };

  const handleConfirmUpi = async () => {
    if (!upiIntent || upiRef.trim().length < 6) {
      Alert.alert('Invalid UTR', 'Enter a valid UPI UTR / Reference ID (min 6 characters).');
      return;
    }
    setUpiBusy(true);
    try {
      await api.confirmUpiPayment(upiIntent.bookingId, upiRef.trim());
      setBookings((prev) =>
        prev.map((b) => (b.bookingId === upiIntent.bookingId ? { ...b, paymentStatus: 'PAID' } : b))
      );
      setUpiIntent(null);
      Alert.alert('Success', 'UPI payment confirmed!');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to confirm payment.');
    } finally {
      setUpiBusy(false);
    }
  };

  const handlePublishReview = async () => {
    if (!reviewBooking || !comment.trim()) {
      Alert.alert('Comment Required', 'Please write a short review.');
      return;
    }
    setReviewBusy(true);
    try {
      await api.createReview({
        bookingId: reviewBooking.bookingId,
        rating,
        comment: comment.trim(),
      });
      setReviewBooking(null);
      setComment('');
      setRating(5);
      Alert.alert('Thank You!', 'Your review has been published.');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to submit review.');
    } finally {
      setReviewBusy(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.center}>
        <Ionicons name="qr-code-outline" size={48} color={colors.emerald} />
        <Text style={styles.emptyTitle}>Sign in to view your QR Tickets</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation.navigate('Account')}>
          <Text style={styles.primaryBtnText}>Go to Login</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.heading}>My QR Passes & Bookings</Text>
        <Text style={styles.sub}>Show your QR pass at the hub or complete UPI payment</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.emerald} />
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.bookingId}
          contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadBookings(true)}
              tintColor={colors.emerald}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>No bookings yet</Text>
              <Text style={styles.sub}>Explore parking, sports turfs, or rental vehicles to book.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
              item.qrCodeToken
            )}`;
            const waText = encodeURIComponent(
              `Play&Park Pass: ${item.bookingNumber}\n${item.facilityName}\n${item.resourceName}\nTotal: ₹${item.totalAmount}`
            );

            return (
              <View style={styles.ticket}>
                <View style={styles.between}>
                  <Text style={styles.bookingNum}>{item.bookingNumber}</Text>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusText}>
                      {item.bookingStatus} • {item.paymentStatus}
                    </Text>
                  </View>
                </View>

                <Text style={styles.facName}>{item.facilityName}</Text>
                <Text style={styles.meta}>{item.resourceName}</Text>

                <View style={styles.qrRow}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.meta}>
                      Start: {new Date(item.startDateTime).toLocaleString('en-IN')}
                    </Text>
                    <Text style={styles.meta}>
                      End: {new Date(item.endDateTime).toLocaleString('en-IN')}
                    </Text>
                    <Text style={styles.amount}>₹{item.totalAmount}</Text>
                  </View>
                  <View style={styles.qrBox}>
                    <Image source={{ uri: qrUrl }} style={{ width: 92, height: 92 }} />
                  </View>
                </View>

                <View style={styles.actionsRow}>
                  {item.paymentStatus !== 'PAID' && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: colors.sky }]}
                      onPress={() => handleOpenUpi(item.bookingId)}
                    >
                      <Text style={styles.actionBtnText}>Pay UPI</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.emeraldBg, borderWidth: 1, borderColor: colors.emerald }]}
                    onPress={() => Linking.openURL(`https://wa.me/?text=${waText}`)}
                  >
                    <Text style={[styles.actionBtnText, { color: colors.emeraldLight }]}>WhatsApp</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.amberBg, borderWidth: 1, borderColor: colors.amber }]}
                    onPress={() => setReviewBooking(item)}
                  >
                    <Text style={[styles.actionBtnText, { color: colors.amberLight }]}>Rate ★</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* UPI Modal */}
      <Modal visible={!!upiIntent} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.facName}>Pay via UPI</Text>
            <Text style={styles.meta}>
              {upiIntent?.payeeName} ({upiIntent?.upiVpa})
            </Text>
            {upiIntent && (
              <View style={[styles.qrBox, { alignSelf: 'center', marginVertical: 14 }]}>
                <Image
                  source={{
                    uri: `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                      upiIntent.upiUri
                    )}`,
                  }}
                  style={{ width: 160, height: 160 }}
                />
              </View>
            )}
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.sky, marginBottom: 10 }]}
              onPress={() => upiIntent && Linking.openURL(upiIntent.upiUri)}
            >
              <Text style={styles.primaryBtnText}>Open GPay / PhonePe / Paytm</Text>
            </TouchableOpacity>

            <TextInput
              style={styles.input}
              placeholder="Enter 12-digit UPI UTR Reference *"
              placeholderTextColor={colors.textMuted}
              value={upiRef}
              onChangeText={setUpiRef}
            />
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.input }]}
                onPress={() => setUpiIntent(null)}
              >
                <Text style={styles.actionBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.emerald }]}
                disabled={upiBusy}
                onPress={handleConfirmUpi}
              >
                <Text style={styles.actionBtnText}>{upiBusy ? 'Saving...' : 'Confirm Payment'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Review Modal */}
      <Modal visible={!!reviewBooking} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.facName}>Rate {reviewBooking?.facilityName}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginVertical: 12 }}>
              {[1, 2, 3, 4, 5].map((s) => (
                <TouchableOpacity key={s} onPress={() => setRating(s)}>
                  <Ionicons
                    name={s <= rating ? 'star' : 'star-outline'}
                    size={30}
                    color={colors.amberLight}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              multiline
              placeholder="Share your feedback..."
              placeholderTextColor={colors.textMuted}
              value={comment}
              onChangeText={setComment}
            />
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.input }]}
                onPress={() => setReviewBooking(null)}
              >
                <Text style={styles.actionBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.amber }]}
                disabled={reviewBusy}
                onPress={handlePublishReview}
              >
                <Text style={styles.actionBtnText}>{reviewBusy ? 'Saving...' : 'Publish Review'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { padding: 16, paddingBottom: 8 },
  heading: { color: colors.white, fontSize: 20, fontWeight: '800' },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  emptyTitle: { color: colors.white, fontSize: 17, fontWeight: '800' },
  ticket: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bookingNum: { color: colors.skyLight, fontWeight: '800', fontSize: 13 },
  statusPill: { backgroundColor: colors.emeraldBg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill },
  statusText: { color: colors.emeraldLight, fontSize: 10, fontWeight: '800' },
  facName: { color: colors.white, fontSize: 16, fontWeight: '800' },
  meta: { color: colors.textSecondary, fontSize: 12 },
  qrRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  amount: { color: colors.emeraldLight, fontSize: 18, fontWeight: '900', marginTop: 4 },
  qrBox: { backgroundColor: colors.white, padding: 6, borderRadius: radii.sm },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  actionBtn: { flex: 1, paddingVertical: 9, borderRadius: radii.sm, alignItems: 'center' },
  actionBtnText: { color: colors.white, fontWeight: '800', fontSize: 12 },
  primaryBtn: { backgroundColor: colors.emerald, paddingHorizontal: 20, paddingVertical: 12, borderRadius: radii.md, alignItems: 'center' },
  primaryBtnText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: colors.card, borderRadius: radii.lg, padding: 20, borderWidth: 1, borderColor: colors.border, gap: 10 },
  input: { backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12, color: colors.white, fontSize: 14 },
});

