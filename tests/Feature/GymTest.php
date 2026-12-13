<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class GymTest extends TestCase
{
    use RefreshDatabase;

    private const PERIOD = '?from=2026-10-01&to=2026-10-31';
    private const ACTIVITY = ['activity_date' => '2026-10-01', 'name' => 'مشي', 'duration_minutes' => 20];
    private const MEAL = ['meal_date' => '2026-10-31', 'name' => 'غداء', 'calories' => null];
    private const QUESTION = ['from' => '2026-10-01', 'to' => '2026-10-31', 'question' => 'كيف كان انتظامي؟'];

    private function user(string $email = 'trainee@example.test'): User
    {
        return User::create(['name' => 'متدرب', 'email' => $email, 'password' => 'test-password'])->refresh();
    }

    public function test_rephrasing_a_sparse_record_answer_uses_one_daily_request(): void
    {
        $this->actingAs($this->user());
        $this->postJson('/api/logs/activity', self::ACTIVITY)->assertNoContent();
        config(['services.deepseek.key'=>'test']);
        Http::fake(['api.deepseek.com/*'=>Http::sequence()
            ->push(['choices'=>[['message'=>['content'=>'حصة واحدة لا تكفي للحكم على الانتظام']]]])
            ->push(['choices'=>[['message'=>['content'=>'سجلت ٢٠ دقيقة مشياً. كرر الحصة بإيقاع مريح.']]]])]);
        $body = self::QUESTION + ['mode'=>'activity','fields'=>['activity_daily']];
        $ticket = $this->postJson('/api/assistant/preview',$body)->json('ticket');
        $this->postJson('/api/assistant/answer',$body+['ticket'=>$ticket,'consent'=>true])
            ->assertOk()->assertJsonPath('remaining',4)->assertJsonPath('answer','سجلت ٢٠ دقيقة مشياً. كرر الحصة بإيقاع مريح.');
        Http::assertSentCount(2);
    }

    public function test_coach_analytics_and_external_consent_are_separate(): void
    {
        $player = $this->user();
        $coach = $this->user(User::COACH_EMAIL);
        $coach->forceFill(['role'=>'admin','ai_daily_limit'=>20])->save();
        $path = '/api/coach/players/'.$player->id;
        $grant = self::QUESTION + ['scope'=>'both','consent'=>true];
        $this->actingAs($player)->getJson($path.'/analytics')->assertForbidden();
        $this->postJson('/api/logs/activity', self::ACTIVITY + ['note'=>'PRIVATE'])->assertNoContent();
        $this->postJson('/api/logs/activity', self::ACTIVITY)->assertNoContent();
        $this->postJson('/api/logs/meal', self::MEAL)->assertNoContent();
        $this->postJson('/api/logs/meal', array_merge(self::MEAL,['calories'=>0]))->assertNoContent();
        $this->putJson('/api/diary-grant',$grant)->assertOk();
        $body = self::QUESTION + ['mode'=>'overview','fields'=>['activity_daily','meal_daily','activity_types']];
        $this->actingAs($coach)->getJson($path.'/analytics')->assertOk()
            ->assertJsonPath('current.activity.days',1)->assertJsonPath('current.activity.count',2)
            ->assertJsonPath('current.activity.total',40)->assertJsonPath('current.meal.known',1)
            ->assertJsonPath('current.meal.total',0)->assertJsonPath('current.activity.gap',30);
        $this->postJson($path.'/assistant/preview',$body)->assertForbidden();
        $this->actingAs($player)->putJson('/api/diary-grant',$grant+['allow_ai'=>true])->assertOk();
        $this->actingAs($coach)->getJson($path.'/analytics'.self::PERIOD.'&compare_from=2026-09-01&compare_to=2026-09-30')->assertForbidden();
        foreach (['goal','names','notes'] as $field) {
            $this->postJson($path.'/assistant/preview',array_merge($body,['fields'=>[$field]]))->assertForbidden();
        }
        $preview = $this->postJson($path.'/assistant/preview',$body)->assertOk();
        $this->assertStringNotContainsString('PRIVATE',$preview->getContent());
        $this->actingAs($player)->putJson('/api/diary-grant',$grant+['allow_ai'=>true])->assertOk();
        Http::fake(['api.deepseek.com/*'=>Http::response(['choices'=>[['message'=>['content'=>'نتيجة']]]])]);
        config(['services.deepseek.key'=>'test']);
        $this->actingAs($coach)->postJson($path.'/assistant/answer',$body+['ticket'=>$preview->json('ticket'),'consent'=>true])->assertConflict();
        Http::assertNothingSent();
        $ticket = $this->postJson($path.'/assistant/preview',$body)->json('ticket');
        $this->postJson($path.'/assistant/answer',$body+['ticket'=>$ticket,'consent'=>true])->assertOk()->assertJsonPath('remaining',19);
        $this->actingAs($player)->getJson('/api/assistant')->assertJsonPath('remaining',5);
        $this->deleteJson('/api/diary-grant')->assertNoContent();
        $this->actingAs($coach)->getJson($path.'/analytics')->assertForbidden();
    }

    public function test_diary_access_requires_current_grant_and_matches_dates_and_owner(): void
    {
        $player = $this->user();
        $coach = $this->user(User::COACH_EMAIL);
        $coach->forceFill(['role'=>'admin'])->save();
        $path = '/api/coach/grants/'.$player->id;
        $this->actingAs($coach)->getJson($path.'/activity')->assertForbidden();
        $this->actingAs($player)->putJson('/api/diary-grant',self::QUESTION + ['scope'=>'activity'])->assertUnprocessable();
        $this->postJson('/api/logs/activity',self::ACTIVITY + ['note'=>'visible'])->assertNoContent();
        $this->postJson('/api/logs/activity',array_merge(self::ACTIVITY,['activity_date'=>'2025-01-01']))->assertNoContent();
        $this->putJson('/api/diary-grant',self::QUESTION + ['scope'=>'activity','consent'=>true])->assertOk();
        $this->actingAs($coach)->getJson($path.'/activity')->assertOk()->assertJsonPath('total',1)->assertJsonPath('data.0.note','visible');
        $this->getJson($path.'/meal')->assertForbidden();
        $this->actingAs($player)->deleteJson('/api/diary-grant')->assertNoContent();
        $this->actingAs($coach)->getJson($path.'/activity')->assertForbidden();
    }

    public function test_chat_field_selection_and_tool_switches(): void
    {
        $this->actingAs($this->user());
        $general = ['mode'=>'chat','question'=>'سؤال عام','fields'=>[]];
        $preview = $this->postJson('/api/assistant/preview',$general)->assertOk();
        $this->assertSame(['الأداة','السؤال'],array_keys($preview->json('payload')));
        $activity = array_merge(self::QUESTION,['mode'=>'activity','fields'=>['minutes']]);
        $this->postJson('/api/logs/activity',self::ACTIVITY)->assertNoContent();
        $preview = $this->postJson('/api/assistant/preview',$activity)->assertOk();
        $this->assertSame(['الأداة','السؤال','بداية الفترة','نهاية الفترة','مدة النشاط بالدقائق'],array_keys($preview->json('payload')));
        $this->assertSame(20,$preview->json('payload.مدة النشاط بالدقائق'));
        $this->postJson('/api/assistant/answer',array_merge($activity,['fields'=>['days'],'consent'=>true,'ticket'=>$preview->json('ticket')]))->assertConflict();
        \App\Models\SiteSettings::current()->update(['assistant_modes'=>[]]);
        $this->postJson('/api/assistant/preview',$general)->assertForbidden();
    }

    public function test_demo_reset_preserves_usage_and_other_players(): void
    {
        $demo = app(\App\Services\DemoPlayer::class);
        $demo->create('test-password-123');
        $user = User::where('is_demo',true)->firstOrFail();
        $this->assertSame(56,DB::table('meal_logs')->where('user_id',$user->id)->count());
        DB::table('ai_daily_usage')->insert(['user_id'=>$user->id,'usage_date'=>now()->toDateString(),'used_count'=>2]);
        $other = $this->user();
        $this->actingAs($other)->postJson('/api/logs/meal',self::MEAL)->assertNoContent();
        $this->postJson('/api/coach/demo/reset')->assertForbidden();
        $demo->reset();
        $this->assertSame(1,DB::table('meal_logs')->where('user_id',$other->id)->count());
        $this->assertSame(2,DB::table('ai_daily_usage')->where('user_id',$user->id)->value('used_count'));
    }

    public function test_only_designated_coach_can_manage_the_single_roster(): void
    {
        $this->postJson('/api/register', ['email' => strtoupper(User::COACH_EMAIL), 'name' => 'مدرب', 'password' => 'test-password'])->assertUnprocessable();
        $player = $this->user();
        $this->actingAs($player)->getJson('/api/coach/overview')->assertForbidden();
        $other = $this->user('other@example.test');
        $other->forceFill(['role' => 'admin'])->save();
        $this->actingAs($other)->getJson('/api/accounts')->assertUnauthorized();
        $coach = $this->user(User::COACH_EMAIL);
        $coach->forceFill(['role' => 'admin'])->save();
        $this->actingAs($coach)->getJson('/api/coach/overview')->assertJsonPath('players', 1)->assertJsonPath('active', 1);
        $this->putJson('/api/accounts/'.$player->id, ['ai_daily_limit' => 3])->assertNoContent();
        $this->putJson('/api/accounts/'.$player->id, ['status' => 'disabled'])->assertNoContent();
        $this->getJson('/api/accounts?status=disabled')->assertJsonPath('data.0.ai_daily_limit', 3);
        $this->getJson('/api/accounts?status=active')->assertJsonPath('total', 0);
        $this->getJson('/api/coach/overview')->assertJsonPath('disabled', 1);
    }

    public function test_site_settings_control_registration_and_new_player_defaults(): void
    {
        $coach = $this->user(User::COACH_EMAIL);
        $coach->forceFill(['role' => 'admin'])->save();
        $settings = ['site_name' => 'نادي حسام', 'registration_open' => false, 'assistant_enabled' => false, 'default_daily_limit' => 8];
        $this->actingAs($coach)->putJson('/api/coach/settings', $settings)->assertOk();
        $this->getJson('/api/coach/settings')->assertJsonPath('default_daily_limit', 8);
        $player = ['name' => 'لاعب', 'email' => 'new@example.test', 'password' => 'test-password'];
        $this->postJson('/api/register', $player)->assertForbidden();
        $this->postJson('/api/accounts', $player)->assertCreated()->assertJsonPath('ai_daily_limit', 8);
        $this->getJson('/api/me')->assertJsonPath('role', 'admin');
        $this->putJson('/api/coach/settings', array_merge($settings, ['registration_open' => true]))->assertOk();
        $this->postJson('/api/register', array_merge($player, ['email' => 'second@example.test']))->assertCreated()->assertJsonPath('ai_daily_limit', 8);
        $this->getJson('/api/assistant')->assertJsonPath('enabled', false);
        $this->postJson('/api/assistant/preview', self::QUESTION)->assertStatus(503);
        $this->putJson('/api/coach/settings', $settings)->assertForbidden();
        $this->postJson('/api/accounts', $player)->assertForbidden();
    }

    public function test_account_lifecycle_and_role_separation(): void
    {
        $credentials = ['email' => 'trainee@example.test', 'password' => 'test-password'];
        $this->postJson('/api/register', $credentials + ['name' => 'متدرب', 'role' => 'admin'])->assertCreated()->assertJsonPath('role', 'trainee');
        $this->postJson('/api/register', $credentials + ['name' => 'متدرب'])->assertJsonValidationErrors('email');
        $this->putJson('/api/goal', ['goal' => 'آخر'])->assertJsonValidationErrors('goal');
        $this->putJson('/api/goal', ['goal' => 'تحسين اللياقة'])->assertOk()->assertJsonPath('goal', 'تحسين اللياقة');
        $this->getJson('/api/accounts')->assertForbidden();
        $this->postJson('/api/logout')->assertNoContent();
        $this->getJson('/api/me')->assertUnauthorized();
        $this->postJson('/api/login', $credentials)->assertOk();
        DB::table('users')->update(['status' => 'disabled']);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/me')->assertUnauthorized();
        $this->postJson('/api/login', $credentials)->assertUnprocessable();
    }

    public function test_password_reset_mail_and_single_use_expiry(): void
    {
        $user = $this->user();
        $this->postJson('/api/forgot', ['email' => $user->email])->assertNoContent();
        $messages = app('mailer')->getSymfonyTransport()->messages();
        $body = $messages->first()->getOriginalMessage()->getTextBody();
        parse_str(parse_url(trim(explode("\n", $body)[1]), PHP_URL_QUERY), $params);
        $credentials = $params + ['password' => 'new-password', 'password_confirmation' => 'new-password'];
        $this->assertNotSame($params['token'], DB::table('password_reset_tokens')->value('token'));
        $this->postJson('/api/reset', $credentials)->assertNoContent();
        $this->postJson('/api/reset', $credentials)->assertUnprocessable();
        $credentials['token'] = Password::createToken($user);
        $this->travel(61)->minutes();
        $this->postJson('/api/reset', $credentials)->assertUnprocessable();
    }

    public function test_records_periods_ownership_and_statistics(): void
    {
        $first = $this->user();
        $this->actingAs($first);
        foreach (['activity' => self::ACTIVITY, 'meal' => self::MEAL] as $kind => $data) {
            $this->postJson('/api/logs/'.$kind, $data)->assertNoContent();
            $this->putJson('/api/logs/'.$kind.'/1', array_merge($data, ['note' => 'ملاحظة']))->assertNoContent();
            $this->getJson('/api/logs/'.$kind.self::PERIOD)->assertJsonPath('data.0.note', 'ملاحظة');
        }
        $this->postJson('/api/logs/activity', self::ACTIVITY)->assertNoContent();
        $this->getJson('/api/summary'.self::PERIOD)->assertJsonPath('activity_days', 1)->assertJsonPath('meals', 1)->assertJsonPath('calories', null);
        foreach ([-1, 'abc', 1.5] as $bad) {
            $this->postJson('/api/logs/meal', array_merge(self::MEAL, ['calories' => $bad]))->assertJsonValidationErrors('calories');
        }
        $this->postJson('/api/logs/activity', array_merge(self::ACTIVITY, ['duration_minutes' => 0]))->assertJsonValidationErrors('duration_minutes');
        $this->postJson('/api/logs/meal', array_merge(self::MEAL, ['calories' => 0]))->assertNoContent();
        $this->getJson('/api/summary'.self::PERIOD)->assertJsonPath('calories', 0)->assertJsonPath('meals', 2);
        $this->getJson('/api/summary?from=2026-11-02&to=2026-11-01')->assertJsonValidationErrors('to');
        $this->actingAs($this->user('other@example.test'));
        foreach (['meal' => self::MEAL, 'activity' => self::ACTIVITY] as $kind => $data) {
            $this->getJson('/api/logs/'.$kind.self::PERIOD)->assertJsonPath('total', 0);
            $this->putJson('/api/logs/'.$kind.'/1', $data)->assertNotFound();
            $this->deleteJson('/api/logs/'.$kind.'/1')->assertNotFound();
        }
        $this->actingAs($first);
        $this->deleteJson('/api/logs/meal/1')->assertNoContent();
        $this->getJson('/api/summary'.self::PERIOD)->assertJsonPath('meals', 1);
    }

    public function test_preview_and_provider_share_only_the_confirmed_sections(): void
    {
        $this->actingAs($this->user());
        Http::fake(['api.deepseek.com/*' => Http::response(['choices' => [['message' => ['content' => 'رد']]]])]);
        config(['services.deepseek.key' => 'test']);
        foreach (['meal' => 'أيام النشاط', 'activity' => 'عدد الوجبات'] as $scope => $excluded) {
            $data = self::QUESTION + ['scope' => $scope];
            $preview = $this->postJson('/api/assistant/preview', $data)->assertOk();
            $payload = $preview->json('payload');
            $this->assertArrayNotHasKey($excluded, $payload);
            $this->postJson('/api/assistant/answer', $data + ['ticket' => $preview->json('ticket'), 'consent' => true])->assertOk();
            Http::assertSent(fn ($request) => json_decode($request['messages'][1]['content'], true) === $payload);
        }
        $preview = $this->postJson('/api/assistant/preview', self::QUESTION + ['scope' => 'meal'])->assertOk();
        $this->postJson('/api/assistant/answer', self::QUESTION + ['scope' => 'both', 'ticket' => $preview->json('ticket'), 'consent' => true])->assertConflict();
        Http::assertSentCount(2);
    }

    public function test_view_saved_record_can_open_its_correct_page(): void
    {
        $this->actingAs($this->user());
        $created = $this->postJson('/api/logs/activity', self::ACTIVITY)->assertNoContent();
        $id = $created->headers->get('X-Record-Id');
        for ($i = 0; $i < 20; $i++) {
            $this->postJson('/api/logs/activity', self::ACTIVITY)->assertNoContent();
        }
        $this->getJson('/api/logs/activity'.self::PERIOD.'&focus='.$id)
            ->assertJsonPath('current_page', 2)->assertJsonPath('data.0.id', (int) $id);
    }

    private function ticket(): array
    {
        $preview = $this->postJson('/api/assistant/preview', self::QUESTION)->assertOk();
        return self::QUESTION + ['ticket' => $preview->json('ticket'), 'consent' => true];
    }

    public function test_assistant_consent_quota_replay_and_midnight(): void
    {
        Date::setTestNow('2026-10-01 20:59:00 UTC');
        config(['services.deepseek.key' => 'test']);
        Http::preventStrayRequests();
        Http::fake(['api.deepseek.com/*' => Http::response(['choices' => [['message' => ['content' => 'إجابة']]]])]);
        $this->actingAs($this->user());
        $request = $this->ticket();
        $this->postJson('/api/assistant/answer', array_merge($request, ['consent' => false]))->assertUnprocessable();
        $this->postJson('/api/logs/meal', self::MEAL)->assertNoContent();
        $this->postJson('/api/assistant/answer', $request)->assertConflict();
        Http::assertNothingSent();
        for ($i = 1; $i <= 5; $i++) {
            $request = $this->ticket();
            $this->postJson('/api/assistant/answer', $request)->assertOk()->assertJsonPath('remaining', 5 - $i);
            if ($i === 1) {
                $this->postJson('/api/assistant/answer', $request)->assertConflict();
            }
        }
        $this->postJson('/api/assistant/answer', $this->ticket())->assertStatus(429);
        Http::assertSentCount(5);
        $this->travel(1)->minute();
        $this->getJson('/api/assistant')->assertJsonPath('remaining', 5);
        $this->postJson('/api/assistant/answer', $this->ticket())->assertOk();
        $this->assertDatabaseCount('ai_daily_usage', 2);
    }

    public function test_admin_limits_and_provider_failure(): void
    {
        config(['services.deepseek.key' => 'test']);
        Http::fake(['api.deepseek.com/*' => Http::response([], 503)]);
        $first = $this->user();
        $this->actingAs($first);
        $this->postJson('/api/assistant/answer', $this->ticket())->assertStatus(503);
        $this->getJson('/api/assistant')->assertJsonPath('remaining', 5);
        $admin = $this->user(User::COACH_EMAIL);
        $admin->forceFill(['role' => 'admin'])->save();
        $this->actingAs($admin);
        $this->getJson('/api/logs/activity'.self::PERIOD)->assertForbidden();
        $this->getJson('/api/accounts?search=trainee')->assertJsonCount(1, 'data')->assertJsonMissingPath('data.0.goal');
        $this->putJson('/api/accounts/'.$first->id, ['status' => 'active', 'ai_daily_limit' => -1])->assertUnprocessable();
        $this->putJson('/api/accounts/'.$first->id, ['status' => 'active', 'ai_daily_limit' => 0])->assertNoContent();
        $this->actingAs($first->fresh());
        $this->postJson('/api/assistant/answer', $this->ticket())->assertStatus(429);
        $this->getJson('/api/summary'.self::PERIOD)->assertOk();
        Http::assertSentCount(1);
    }
}
