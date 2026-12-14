import { UserList, type ListProps } from "./user-list";

export default function Page(props: ListProps) {
  return <UserList {...props} title="All Users" base="/dashboard/users" />;
}
