import path from 'path'
import { buildFigmaConfig } from '@payloadcms/figma'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { ja as adminLanguage } from '@payloadcms/translations/languages/ja'
import { fileURLToPath } from 'url'
import { Admins } from './collections/Admins'
import { Media } from './collections/Media'
import { Folders } from './collections/Folders'
import { Tags } from './collections/Tags'
import { Users, Invitations, InvitationClaims } from './collections/Members'
import { memberMail } from './lib/member-mail'
import { Cohorts, Communities, CommunityAffiliations, CommunityMembers, Departments } from './collections/Community'
import { DevelopmentFixedRoles, DevelopmentInvitations, DevelopmentInviteClaims } from './collections/DevelopmentInvitations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildFigmaConfig({
  admin: {
    user: Admins.slug,
    constrainWidth: true,
    dashboard: {
      widgets: [],
      defaultLayout: [
        { widgetSlug: 'activity', width: 'full' },
        { widgetSlug: 'collections', width: 'full' },
      ],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  i18n: {
    fallbackLanguage: 'ja',
    supportedLanguages: { 'ja': adminLanguage },
  },
  collections: [Admins, Media, Folders, Tags, Users, Invitations, InvitationClaims, Departments, Cohorts, Communities, CommunityAffiliations, CommunityMembers, DevelopmentInvitations, DevelopmentInviteClaims, DevelopmentFixedRoles],
  email: memberMail,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  localization: {
    locales: [{ code: 'en', label: 'English' }],
    fallback: true,
    defaultLocale: 'en',
  },
  plugins: [mcpPlugin({})],
  figma: {
    imageTransforms: {
      collections: { [Media.slug]: { variants: [] } },
    },
  },
})
