import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Gamepad2,
  QrCode,
  Sparkles,
  ArrowRight,
  AlertCircle,
  Loader2,
  IdCard,
  Coins,
  Palette,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AvatarRenderer, BUILTIN_AVATAR_CATALOG } from '../components/avatar/AvatarRenderer';
import { QuestionBlockIcon } from '../components/ui/WorldDecorations';
import { joinGameRoomRPC } from '../services/gameEngineService';
import { formatStudentThreeDigitIdentity } from '../lib/securityGuard';
import {
  ensureStudentVaultProfile,
  fetchStudentVaultFromCloud,
  getStudentVaultProfile,
  saveStudentVaultAvatar,
  StudentVaultProfile,
} from '../lib/studentIdentityVault';
import { AvatarSlot } from '../types/database';
import { soundEngine } from '../lib/soundEngine';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { avatarConfig, setLocalAvatarConfig, isSupabaseConfigured } = useAuth();

  // Simple 2-step Join: Room PIN (6 digits) + Student ID Last 3 Digits (NO name needed!)
  const [pinCode, setPinCode] = useState(searchParams.get('pin') || '');
  const [studentIdLast3, setStudentIdLast3] = useState(() => {
    try {
      return window.localStorage.getItem('kw_student_id_last3') || '';
    } catch {
      return '';
    }
  });
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [activeSlot, setActiveSlot] = useState<AvatarSlot>('hat');
  const [cloudVault, setCloudVault] = useState<StudentVaultProfile | null>(null);

  const localVault = useMemo(() => {
    if (/^\d{3}$/.test(studentIdLast3.trim())) {
      return getStudentVaultProfile('รหัส', studentIdLast3.trim());
    }
    return null;
  }, [studentIdLast3]);

  const matchedVault = cloudVault || localVault;

  useEffect(() => {
    if (!/^\d{3}$/.test(studentIdLast3.trim())) {
      setCloudVault(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      fetchStudentVaultFromCloud('รหัส', studentIdLast3.trim())
        .then((res) => {
          if (!cancelled && res) {
            setCloudVault(res);
            setLocalAvatarConfig(res.avatarConfig, res.displayIdentity);
          }
        })
        .catch(() => {});
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [studentIdLast3]);

  useEffect(() => {
    if (matchedVault) {
      setLocalAvatarConfig(matchedVault.avatarConfig, matchedVault.displayIdentity);
    }
  }, [matchedVault?.identityKey]);

  const handleQuickJoinGame = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playJumpSound();
    setJoinError(null);

    const cleanPin = pinCode.trim();
    if (!/^[0-9]{6}$/.test(cleanPin)) {
      soundEngine.playWrongSound();
      setJoinError('กรุณากรอกรหัสเข้าห้อง (PIN) เป็นตัวเลข 6 หลัก');
      return;
    }

    const identity = formatStudentThreeDigitIdentity(studentIdLast3);
    if (!identity.valid) {
      soundEngine.playWrongSound();
      setJoinError(identity.error || 'กรุณากรอกเลข 3 ตัวหลังของรหัสนักเรียนให้ครบ 3 หลัก');
      return;
    }

    setJoinLoading(true);
    try {
      try {
        window.localStorage.setItem('kw_student_id_last3', identity.digits);
      } catch {
        // Ignore storage errors
      }

      const fromCloud = await fetchStudentVaultFromCloud(
        identity.vaultRealName,
        identity.digits
      ).catch(() => null);
      const vault =
        fromCloud ||
        ensureStudentVaultProfile(identity.vaultRealName, identity.digits, avatarConfig);
      const activeAvatar = fromCloud ? fromCloud.avatarConfig : avatarConfig;
      saveStudentVaultAvatar(vault.identityKey, activeAvatar);

      const participant = await joinGameRoomRPC(cleanPin, identity.formatted, activeAvatar);
      soundEngine.playPowerUpSound();
      window.sessionStorage.setItem(
        `kw_participant_${participant.room_id}`,
        JSON.stringify(participant)
      );
      navigate(`/play/${participant.room_id}?pin=${cleanPin}`);
    } catch (err) {
      soundEngine.playWrongSound();
      setJoinError(err instanceof Error ? err.message : 'ไม่สามารถเข้าร่วมห้องสอบได้');
    } finally {
      setJoinLoading(false);
    }
  };

  const starterItemsForSlot = BUILTIN_AVATAR_CATALOG.filter(
    (item) => item.slot === activeSlot && item.is_starter
  );

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-4 py-5 sm:py-10 pb-28 md:pb-20 flex flex-col gap-5 sm:gap-7">
      {/* Ultra-Clean 2-Field Instant Join Card */}
      <motion.div
        initial={{ y: 14, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="card-game p-5 sm:p-7 md:p-8 space-y-5"
      >
        <div className="flex items-center justify-between border-b-4 border-slate-900 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-kw-green border-3 border-slate-900 flex items-center justify-center text-white shadow-block-sm shrink-0">
              <Gamepad2 className="w-7 h-7" />
            </div>
            <div>
              <h1 className="font-game text-2xl sm:text-3xl font-extrabold text-slate-900">
                เข้าห้องสอบ / กิจกรรม
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-slate-600">
                ใส่แค่ <strong>รหัสห้อง 6 หลัก</strong> และ <strong>เลข 3 ตัวหลังรหัสนักเรียน</strong> เข้าได้เลย!
              </p>
            </div>
          </div>
          <QrCode className="w-8 h-8 text-slate-800 hidden sm:block shrink-0" />
        </div>

        <form onSubmit={handleQuickJoinGame} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            {/* Field 1: 6-Digit Room PIN */}
            <div className="sm:col-span-7">
              <label className="block text-sm font-extrabold text-slate-800 mb-1.5">
                1. รหัสห้องสอบ (PIN 6 หลัก)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pinCode}
                onChange={(e) => {
                  soundEngine.playClickSound();
                  setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                }}
                placeholder="000000"
                className="w-full text-center font-game text-3xl tracking-[0.25em] font-extrabold rounded-2xl border-4 border-slate-900 bg-white py-3.5 px-4 focus:outline-none focus:ring-4 focus:ring-kw-yellow"
                required
              />
            </div>

            {/* Field 2: Last 3 Digits Only */}
            <div className="sm:col-span-5">
              <label className="block text-sm font-extrabold text-slate-800 mb-1.5 flex items-center gap-1.5">
                <IdCard className="w-4 h-4 text-kw-red" />
                <span>2. รหัสนักเรียน 3 ตัวหลัง</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                value={studentIdLast3}
                onChange={(e) => setStudentIdLast3(e.target.value.replace(/\D/g, '').slice(0, 3))}
                placeholder="เช่น 045"
                autoFocus={Boolean(pinCode)}
                className="w-full text-center font-game text-3xl tracking-[0.22em] font-extrabold rounded-2xl border-4 border-slate-900 bg-amber-50 py-3.5 px-4 text-slate-900 focus:outline-none focus:ring-4 focus:ring-kw-blue"
                required
              />
            </div>
          </div>

          {/* Returning Student Cloud Vault Preview + Quick Optional Avatar Toggle */}
          <div className="p-3 rounded-2xl bg-sky-50 border-2 border-slate-900 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <AvatarRenderer config={avatarConfig} size="sm" animate={false} />
              <div className="text-xs font-bold text-slate-800">
                {matchedVault ? (
                  <div className="space-y-0.5">
                    <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-kw-orange" />
                      <span>พบข้อมูลเดิมของ {matchedVault.displayIdentity}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1 text-amber-800 font-extrabold">
                        <Coins className="w-3 h-3" /> {matchedVault.walletCoins.toLocaleString()} เหรียญ
                      </span>
                      <span>•</span>
                      <span className="text-kw-blue font-extrabold">Lv.{matchedVault.level}</span>
                    </div>
                  </div>
                ) : (
                  <span>
                    {/^\d{3}$/.test(studentIdLast3)
                      ? `พร้อมเข้าห้องในชื่อ "รหัส #${studentIdLast3}"`
                      : 'กรอกเลข 3 ตัวหลังเพื่อโหลดตัวละครของคุณ'}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAvatarPicker((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-kw-yellow border-2 border-slate-900 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Palette className="w-3.5 h-3.5 text-kw-blue" />
              <span>{showAvatarPicker ? 'ซ่อนแต่งตัวละคร' : 'แต่งตัวละคร'}</span>
            </button>
          </div>

          {/* Collapsible Quick Avatar Customizer */}
          {showAvatarPicker && (
            <div className="bg-white border-3 border-slate-900 rounded-2xl p-3.5 space-y-3">
              <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-1 sm:flex-wrap sm:pb-0">
                {(
                  [
                    { slot: 'gender', label: '👦👧 เพศ' },
                    { slot: 'face', label: '😊 หน้าตา' },
                    { slot: 'hair', label: '💇 ทรงผม' },
                    { slot: 'outfit', label: '👕 เสื้อผ้า' },
                    { slot: 'hat', label: '🎩 หมวก/โบว์' },
                    { slot: 'accessory', label: '👓 ของแต่ง' },
                  ] as Array<{ slot: AvatarSlot; label: string }>
                ).map((s) => (
                  <button
                    key={s.slot}
                    type="button"
                    onClick={() => {
                      soundEngine.playClickSound();
                      setActiveSlot(s.slot);
                    }}
                    className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-bold border-2 border-slate-900 ${
                      activeSlot === s.slot
                        ? 'bg-kw-yellow text-slate-900'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {starterItemsForSlot.map((item) => {
                  const keyMap: Record<AvatarSlot, keyof typeof avatarConfig> = {
                    gender: 'gender',
                    face: 'face',
                    base_character: 'base',
                    hair: 'hair',
                    outfit: 'outfit',
                    hat: 'hat',
                    accessory: 'accessory',
                  };
                  const propKey = keyMap[activeSlot];
                  const isSelected = avatarConfig[propKey] === item.code;
                  const itemPreviewConfig = {
                    ...avatarConfig,
                    [propKey]: item.code,
                  };

                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        soundEngine.playCoinSound();
                        setLocalAvatarConfig({
                          ...avatarConfig,
                          [propKey]: item.code,
                        });
                      }}
                      className={`p-2 rounded-xl border-2 border-slate-900 text-left text-xs font-bold flex items-center gap-2 transition ${
                        isSelected
                          ? 'bg-kw-yellow shadow-sm ring-2 ring-slate-900'
                          : 'bg-slate-50 hover:bg-amber-50'
                      }`}
                    >
                      <AvatarRenderer config={itemPreviewConfig} size="sm" animate={false} />
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {joinError && (
            <div className="p-3 rounded-xl bg-red-100 border-2 border-red-600 text-red-900 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{joinError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={joinLoading || !isSupabaseConfigured}
            className="btn-game-green w-full text-lg sm:text-xl py-4 flex items-center justify-center gap-2"
          >
            {joinLoading ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin" />
                <span>กำลังเข้าสู่ห้องรอสอบ...</span>
              </>
            ) : (
              <>
                <span>เข้าสู่ห้องสอบทันที!</span>
                <ArrowRight className="w-6 h-6" />
              </>
            )}
          </button>
        </form>
      </motion.div>

      {/* Compact Avatar Studio Shortcut Banner */}
      <div className="card-game p-4 sm:p-5 bg-gradient-to-br from-kw-cream via-amber-50 to-sky-50 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <QuestionBlockIcon size="md" />
          <div>
            <h2 className="font-game text-lg sm:text-xl font-extrabold text-slate-900">
              สตูดิโอตัวละคร &amp; ร้านค้าเหรียญสะสม
            </h2>
            <p className="text-xs text-slate-700 font-medium">
              ดูเลเวล เปิดกล่องสุ่ม และแลกชุดใหม่ด้วยรหัส 3 ตัวหลังของคุณ
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playCoinSound();
            navigate('/student');
          }}
          className="btn-game-yellow w-full sm:w-auto text-xs sm:text-sm px-4 py-2.5 flex items-center justify-center gap-2 shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>ไปหน้าโปรไฟล์นักเรียน</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
