import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  ChartNoAxesColumnIncreasing,
  CreditCard,
  FileText,
  Gem,
  Hash,
  Package,
  Printer,
  ReceiptText,
  Shapes,
  Settings2,
  Store,
  Tag,
  Users,
  UserRound,
} from 'lucide-react-native';

export type MoreScreen =
  | 'home'
  | 'billing'
  | 'funds'
  | 'dailyRates'
  | 'receiptSettings'
  | 'codeSettings'
  | 'userManagement'
  | 'dealers'
  | 'dealerPurchases'
  | 'metals'
  | 'categories'
  | 'stockDetails'
  | 'reports'
  | 'completeLoans'
  | 'loanCustomers'
  | 'loanCustomerDetail'
  | 'editLoanCustomer'
  | 'profile'
  | 'catalog'
  | 'productNames'
  | 'customerViewProducts'
  | 'customerViewProductDetail'
  | 'stickerPrint';

type Props = { onNavigate: (screen: MoreScreen) => void };

const OPTIONS: Array<{
  screen: MoreScreen;
  title: string;
  description: string;
  icon: typeof CircleDollarSign;
}> = [
  {
    screen: 'profile',
    title: 'Admin Profile',
    description: 'View your account details.',
    icon: UserRound,
  },
  {
    screen: 'catalog',
    title: 'Product Catalog',
    description: 'Browse and download your complete product catalog.',
    icon: FileText,
  },
  {
    screen: 'productNames',
    title: 'Product Names',
    description: 'Manage saved English and Tamil names used for billing.',
    icon: Tag,
  },
  {
    screen: 'customerViewProducts',
    title: 'Customer View Products',
    description: 'Preview your live catalog the way customers see it.',
    icon: Package,
  },
  {
    screen: 'billing',
    title: 'Billing',
    description: 'View invoices, create bills, and collect or refund payments.',
    icon: CreditCard,
  },
  {
    screen: 'completeLoans',
    title: 'Complete Loan',
    description: 'Review completed loans and their gold release status.',
    icon: ClipboardList,
  },
  {
    screen: 'stickerPrint',
    title: 'Loan Sticker Print',
    description: 'Select loans and print or share identification stickers.',
    icon: Printer,
  },
  {
    screen: 'loanCustomers',
    title: 'Customers',
    description: 'Browse the customers added to your shop.',
    icon: Users,
  },
  {
    screen: 'funds',
    title: 'Fund Management',
    description: 'View balances, ledger entries, and record a fund transaction.',
    icon: CircleDollarSign,
  },
  {
    screen: 'dailyRates',
    title: 'Daily Gold Rate',
    description: 'Manage precious metal rates, schedules, and rate history.',
    icon: Settings2,
  },
  {
    screen: 'receiptSettings',
    title: 'Receipt Settings',
    description: 'Set the shop branding and contact details printed on receipts.',
    icon: ReceiptText,
  },
  {
    screen: 'reports',
    title: 'Reports',
    description: 'Review loan, billing, and dealer reports.',
    icon: ChartNoAxesColumnIncreasing,
  },
  {
    screen: 'codeSettings',
    title: 'Code Generation',
    description: 'Customize prefixes and number lengths for shop records.',
    icon: Hash,
  },
  {
    screen: 'userManagement',
    title: 'User Management',
    description: 'View registered users and customers across loans, orders, and billing.',
    icon: Users,
  },
  {
    screen: 'dealers',
    title: 'Dealer Management',
    description: 'Manage trade partners, balances, and dealer statements.',
    icon: Store,
  },
  {
    screen: 'dealerPurchases',
    title: 'Dealer Purchases & Payables',
    description: 'Record supplier invoices, adjustments, and payments.',
    icon: ClipboardList,
  },
  {
    screen: 'metals',
    title: 'Metals',
    description: 'Manage the metals used by products and inventory.',
    icon: Gem,
  },
  {
    screen: 'categories',
    title: 'Categories',
    description: 'Add, edit, and organize product categories.',
    icon: Shapes,
  },
  {
    screen: 'stockDetails',
    title: 'Stock Details',
    description: 'Review product stock and update available quantities.',
    icon: Package,
  },
];

const styles = StyleSheet.create({
  optionCard: { height: 72 },
});

export default function More({ onNavigate }: Props) {
  return (
    <ScrollView className="flex-1 bg-[#F8F7F2]" contentContainerClassName="px-4 py-5">
      <View className="mb-5 rounded-3xl bg-[#173F35] p-5">
        <Text className="text-xs font-bold uppercase tracking-[2px] text-[#EAD78A]">
          Shop Administration
        </Text>
        <Text className="mt-1 text-2xl font-extrabold text-white">More</Text>
        <Text className="mt-2 text-sm text-[#DCE8E4]">
          Funds, rates, receipts, dealers, products, and account settings.
        </Text>
      </View>
      {OPTIONS.map(({ screen, title, description, icon: Icon }) => (
        <Pressable
          key={screen}
          testID={`admin-more-option-${screen}`}
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${description}`}
          onPress={() => onNavigate(screen)}
          style={styles.optionCard}
          className="mb-3 flex-row items-center rounded-2xl border border-[#E8D596] bg-white px-3 shadow-sm">
          <View className="h-11 w-11 items-center justify-center rounded-xl border border-[#D8E9DF] bg-[#EAF3EF]">
            <Icon size={21} color="#07564B" strokeWidth={2.2} />
          </View>
          <View className="ml-3 mr-2 flex-1 justify-center">
            <Text numberOfLines={1} className="text-sm font-extrabold text-[#173F35]">
              {title}
            </Text>
            <Text numberOfLines={2} className="mt-1 text-xs leading-4 text-[#6B7E76]">
              {description}
            </Text>
          </View>
          <View className="h-8 w-8 items-center justify-center rounded-full bg-[#F8F3E4]">
            <ChevronRight size={17} color="#A77B15" strokeWidth={2.5} />
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}
