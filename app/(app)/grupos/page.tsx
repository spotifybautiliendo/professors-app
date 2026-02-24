import { getGroupsPageData } from "./actions"
import { GroupsClient } from "@/components/grupos/groups-client"

export default async function GruposPage() {
  const { groups, students, memberships, profiles, featureUnavailableReason } =
    await getGroupsPageData()

  return (
    <GroupsClient
      groups={groups}
      students={students}
      memberships={memberships}
      profiles={profiles}
      featureUnavailableReason={featureUnavailableReason}
    />
  )
}
