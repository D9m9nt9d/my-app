import InfiniteCalendar from '@/constants/InfiniteCalendar';

export default function Tab() {
  return (
    <InfiniteCalendar 
      onAddPress={() => console.log('Hi')}
      onDatePress={(date) => console.log(date.toDateString())} 
    />
  );
}