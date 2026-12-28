export type ExpenseItem = { name: string; price: number; qty?: number };

export type Expense = {
  id: string;
  created_at?: string;
  store: string | null;
  purchase_date: string | null;
  purchase_time: string | null; // "HH:MM"
  total: number | null;
  currency: string;
  category: string | null;
  items: ExpenseItem[];
  note: string | null;
  image_url: string | null;
  itinerary_id?: string | null;
};

export type Profile = { id: string; username: string };
export type TripMember = { itinerary_id: string; user_id: string; role: "owner" | "member"; username?: string };

export type TripPerson = { id: string; name: string; sort_order: number };

export type ShoppingItem = {
  id: string;
  created_at?: string;
  name: string;
  note: string | null;
  checked: boolean;
  sort_order: number;
  price: number;
  qty: number;
  category: string;
  itinerary_id?: string | null;
  person_id: string | null; // 비어 있으면 함께 사는 물건
};

export const SHOPPING_CATEGORIES = ["식품", "기념품", "화장품", "약", "패션", "기타"] as const;

export type JournalEntry = {
  id: string;
  user_id?: string;
  itinerary_id: string | null;
  created_at?: string;
  entry_date: string | null;
  entry_time: string | null;
  place: string | null;
  photo_url: string | null;
  caption: string | null;
  sort_order: number;
};

export type Itinerary = {
  id: string;
  user_id?: string;
  created_at?: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
  share_code?: string | null;
  city?: string | null;
  lodging?: { name?: string; map_query?: string } | null;
  flights?: { arrive?: Flight; depart?: Flight } | null;
  day_themes?: Record<string, DayTheme> | null; // 날짜(YYYY-MM-DD)별 주제
  jpy_krw_rate?: number | null;
  import_key?: string | null;
};

type Flight = { date?: string; time?: string; airport?: string };
type DayTheme = { title: string; subtitle?: string; route?: string };

export type BookingStatus = "none" | "needed" | "booked" | "walk_in";
export type Link = { label: string; url: string };

// 가져온 파일에는 name~note 만 있고, 나머지는 원래 장소와 맞바꿀 때 채워진다
export type Alternative = {
  name: string;
  map_query?: string | null;
  price_text?: string | null;
  note?: string | null;
  links?: Link[];
  booking_status?: BookingStatus;
  booking_time?: string | null;
  booking_note?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  photo_url?: string | null;
};

export type ChecklistItem = {
  id: string;
  itinerary_id: string;
  title: string;
  note: string | null;
  url: string | null;
  due_date: string | null;
  done: boolean;
  sort_order: number;
};

export type ItineraryItem = {
  id: string;
  itinerary_id: string;
  day_date: string | null;
  time: string | null;
  place: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  category: string | null;
  note: string | null;
  sort_order: number;
  photo_url?: string | null;
  memo?: string | null;
  end_time: string | null;
  map_query: string | null;
  booking_status: BookingStatus;
  booking_time: string | null; // "HH:MM"
  booking_note: string | null; // 예약한 이름이나 번호
  hours_checked: boolean;
  price_text: string | null;
  is_optional: boolean;
  people_note: string | null;
  links: Link[];
  alternatives: Alternative[];
  visited_at: string | null;
};

export type ChatMessage = {
  id?: string;
  created_at?: string;
  conversation_id?: string;
  role: "user" | "assistant";
  content: string;
  image?: string | null;
};

export type Conversation = {
  id: string;
  created_at?: string;
  updated_at?: string;
  title: string;
};

export type Translation = {
  id: string;
  created_at?: string;
  original: string | null;
  translation: string | null;
  explanation: string | null;
  image_url: string | null;
  replaced_url: string | null;
  source: "photo" | "live" | "voice" | null;
};

export const CATEGORIES = ["식비", "교통", "쇼핑", "관광", "숙박", "기타"] as const;
export const PLAN_CATEGORIES = ["관광", "식사", "이동", "숙박", "쇼핑", "기타"] as const;

export const EXPENSE_SORTS = [
  { key: "date_desc", label: "날짜 최신순" },
  { key: "date_asc", label: "날짜 오래된순" },
  { key: "category", label: "종류별" },
  { key: "amount_desc", label: "금액 높은순" },
] as const;
export type ExpenseSortKey = typeof EXPENSE_SORTS[number]["key"];
