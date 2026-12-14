import { UserList, type ListProps } from "../user-list";

export default function Page(props: ListProps) {
  return <UserList {...props} title="Customers" base="/dashboard/users/customers" fixedRole="Customer" />;
}
