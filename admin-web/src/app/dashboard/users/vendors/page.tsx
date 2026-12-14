import { UserList, type ListProps } from "../user-list";

export default function Page(props: ListProps) {
  return <UserList {...props} title="Sellers" base="/dashboard/users/vendors" fixedRole="Vendor" />;
}
